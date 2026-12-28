"""Il corpo: forma di ciascuno, scheletro, scarpe, maschere di sopracciglia, barba e attaccatura dei capelli.

Parte dal corpo anatomico di MakeHuman (CC0). Misure in metri, y verso l'alto, la persona guarda verso +z e
la sua sinistra è +x. Tutte le persone hanno gli stessi vertici: cambia solo dove stanno.
"""
import collections
import json
import os

import numpy as np
from PIL import Image
from scipy import ndimage


def smooth(a, b, x):
    t = np.clip((x - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def read_obj(path):
    v, vt, group, faces = [], [], None, collections.defaultdict(list)
    for line in open(path):
        p = line.split()
        if not p:
            continue
        if p[0] == "v":
            v.append([float(x) for x in p[1:4]])
        elif p[0] == "vt":
            vt.append([float(x) for x in p[1:3]])
        elif p[0] == "g":
            group = p[1]
        elif p[0] == "f":
            faces[group].append([tuple(int(a or 0) - 1 for a in q.split("/")[:2]) for q in p[1:]])
    return np.array(v), np.array(vt), faces


def triangles(faces):
    """facce a quattro lati → triangoli; ogni vertice è la coppia (posizione, coordinata della pelle)"""
    out = []
    for f in faces:
        for k in range(1, len(f) - 1):
            out.append((f[0], f[k], f[k + 1]))
    return np.array(out)  # n × 3 × 2


def normals(V, T):
    n = np.cross(V[T[:, 1]] - V[T[:, 0]], V[T[:, 2]] - V[T[:, 0]])
    out = np.zeros_like(V)
    for k in range(3):
        np.add.at(out, T[:, k], n)
    return out / np.maximum(np.linalg.norm(out, axis=1, keepdims=True), 1e-9)


class Base:
    def __init__(self, data):
        self.data = data
        self.v, self.vt, self.faces = read_obj(f"{data}/base.obj")
        self.targets = {}
        rig = json.load(open(f"{data}/rig.game_engine.json"))
        self.rig = rig.get("bones", rig)
        self.bones = []
        # prima i padri e poi i figli
        rest = dict(self.rig)
        while rest:
            for k in list(rest):
                if not rest[k]["parent"] or rest[k]["parent"] in self.bones:
                    self.bones.append(k)
                    del rest[k]
        self.parent = [self.bones.index(self.rig[b]["parent"]) if self.rig[b]["parent"] else -1 for b in self.bones]
        w = json.load(open(f"{data}/weights.game_engine.json"))["weights"]
        self.w = np.zeros((len(self.v), len(self.bones)))
        for b, pairs in w.items():
            if b in self.bones and pairs:
                a = np.array(pairs)
                self.w[a[:, 0].astype(int), self.bones.index(b)] = a[:, 1]
        self.w /= np.maximum(self.w.sum(1, keepdims=True), 1e-9)
        self.body = triangles(self.faces["body"])
        self.eyes = np.concatenate([triangles(self.faces[f"helper-{s}-eye"]) for s in "lr"])
        self.body_ids = np.unique(self.body[:, :, 0])
        self.average = self.v + self.target("macrodetails/caucasian-male-young")
        self.shoe()

    def target(self, name):
        if name not in self.targets:
            d = np.zeros_like(self.v)
            for line in open(f"{self.data}/targets/{name}.target"):
                if line[0] == "#" or not line.strip():
                    continue
                a = line.split()
                d[int(a[0])] = [float(x) for x in a[1:4]]
            self.targets[name] = d
        return self.targets[name]

    def morph(self, name, k):
        """un tratto; «lr» davanti a orecchie, occhi e guance vale per tutti e due i lati"""
        folder, item = name.split("/")
        if os.path.exists(f"{self.data}/targets/{name}.target"):
            return self.target(name) * k
        return (self.target(f"{folder}/l-{item}") + self.target(f"{folder}/r-{item}")) * k

    def shape(self, muscle, weight, height, traits):
        """la forma di una persona, in metri, con i piedi a zero (le scarpe si aggiungono dopo)"""
        V = self.average.copy()
        three = lambda t: {"min": max(0, 1 - 2 * t), "average": 1 - abs(2 * t - 1), "max": max(0, 2 * t - 1)}
        for m, a in three(muscle).items():
            for w, b in three(weight).items():
                if a * b > 0:
                    V += self.target(f"macrodetails/universal-male-young-{m}muscle-{w}weight") * a * b
        for name, k in traits.items():
            V += self.morph(name, k)
        tall = lambda q: np.ptp(q[self.body_ids][:, 1])
        now = tall(V) / 10
        grow = self.target("macrodetails/male-young-averagemuscle-averageweight-" + ("max" if height > now else "min") + "height")
        k = (height - now) / (tall(V + grow) / 10 - now)
        V = (V + grow * k) / 10
        V[:, 1] -= V[self.body_ids][:, 1].min()
        V[:, 0] -= 0
        return V

    def joints(self, V):
        def spot(e):
            if e["strategy"] == "CUBE":
                ids = sorted({a for f in self.faces[e["cube_name"]] for a, _ in f})
                return V[ids].mean(0)
            if e["strategy"] == "MEAN":
                return V[e["vertex_indices"]].mean(0)
            return V[e["vertex_index"]]
        head = np.array([spot(self.rig[b]["head"]) for b in self.bones])
        tail = np.array([spot(self.rig[b]["tail"]) for b in self.bones])
        head[0] = 0
        return head, tail

    # ---- scarpe da ginnastica e calzini
    def shoe(self):
        path = f"{self.data}/clothes/shoes06/shoes06"
        sv, self.shoe_vt, faces = read_obj(path + ".obj")
        self.shoe_tri = triangles([f for g in faces.values() for f in g])
        scale, rows, on = {}, [], False
        for line in open(path + ".mhclo"):
            p = line.split()
            if not p or p[0] == "#":
                continue
            if p[0].endswith("_scale"):
                scale["xyz".index(p[0][0])] = (int(p[1]), int(p[2]), float(p[3]))
            elif p[0] == "vertexboneweights_file":
                on = True
            elif p[0] == "delete_verts":
                on = False
            elif on and len(p) == 9:
                rows.append([float(x) for x in p])
        self.shoe_scale = scale
        r = np.array(rows)
        assert len(r) == len(sv), (len(r), len(sv))
        self.shoe_ref, self.shoe_bary, self.shoe_off = r[:, :3].astype(int), r[:, 3:6], r[:, 6:9]
        self.shoe_w = (self.w[self.shoe_ref] * self.shoe_bary[:, :, None]).sum(1).clip(0)
        self.shoe_w /= np.maximum(self.shoe_w.sum(1, keepdims=True), 1e-9)

    def wear_shoes(self, V):
        k = np.array([abs(V[a, i] - V[b, i]) / d for i, (a, b, d) in sorted(self.shoe_scale.items())])
        return (V[self.shoe_ref] * self.shoe_bary[:, :, None]).sum(1) + self.shoe_off * k


# ---------------------------------------------------------------- maschere del viso
def hairline(z):
    """a che altezza comincia l'attaccatura dei capelli, girando attorno alla testa (z: 1.5 fronte, 0 nuca)"""
    pts = [(-0.7, 7.32), (-0.12, 7.34), (0.02, 7.6), (0.14, 7.92), (0.24, 8.22), (0.42, 8.3), (0.5, 8.05), (0.56, 7.86), (0.7, 7.9), (0.78, 8.12), (0.9, 8.44), (1.08, 8.66), (1.3, 8.8), (1.6, 8.84)]
    return np.interp(z, [p[0] for p in pts], [p[1] for p in pts])


def scalp(p):
    """1 dove crescono i capelli; p in decimetri sulla testa media"""
    wide = np.abs(p[..., 0])
    ear = smooth(0.78, 0.86, wide) * smooth(0.0, 0.1, p[..., 2]) * (p[..., 1] < 8.42)
    return smooth(-0.04, 0.05, p[..., 1] - hairline(p[..., 2])) * (1 - ear)


def beard(p):
    """baffi, pizzetto, guance e mandibola"""
    ax, y, z = np.abs(p[..., 0]), p[..., 1], p[..., 2]
    lip = np.exp(-(((ax / 0.27) ** 2 + ((y - 7.53) / 0.078) ** 2) ** 3)) * (z > 1.2)
    low = 7.615 - 0.3 * np.clip(ax - 0.14, 0, 1) - 1.7 * np.clip(ax - 0.23, 0, 1)
    top = 7.75 - 0.2 * ax
    baffi = smooth(low - 0.02, low + 0.03, y) * (1 - smooth(top - 0.04, top + 0.01, y)) * (1 - smooth(0.27, 0.36, ax)) * (z > 1.2)
    chin = smooth(6.96, 7.06, y) * (1 - smooth(7.3, 7.38, y)) * (1 - smooth(0.2, 0.33, ax)) * (z > 0.9)
    patch = (1 - smooth(0.05, 0.1, ax)) * smooth(7.32, 7.38, y) * (1 - smooth(7.42, 7.46, y)) * (z > 1.2)
    pizzo = np.maximum(chin, patch)
    line = np.interp(z, [0.5, 0.7, 0.95, 1.2, 1.4, 1.6], [7.98, 7.86, 7.7, 7.58, 7.5, 7.46])
    under = np.interp(z, [0.2, 0.6, 1.0, 1.4], [7.3, 7.06, 6.92, 6.95])
    guance = (1 - smooth(line - 0.07, line + 0.04, y)) * smooth(under - 0.1, under + 0.12, y) * smooth(0.42, 0.56, z)
    keep = 1 - np.clip(lip, 0, 1)
    return baffi * keep, pizzo * keep, np.maximum(guance, 0) * keep


HEAD = (0.632, 0.14, 1.0, 0.82)  # il riquadro della testa nella pelle (u0, v0, u1, v1; v dal basso)


def paint_uv(w, h, box, uv, tri, values):
    """riporta sulla pelle dei valori dati ai vertici"""
    out = np.zeros((h, w, values.shape[1]), np.float32)
    hit = np.zeros((h, w), bool)
    X = (uv[:, 0] - box[0]) / (box[2] - box[0]) * w - 0.5
    Y = (1 - (uv[:, 1] - box[1]) / (box[3] - box[1])) * h - 0.5
    for t in tri:
        x, y = X[t], Y[t]
        x0, x1, y0, y1 = int(np.floor(x.min())) - 1, int(np.ceil(x.max())) + 1, int(np.floor(y.min())) - 1, int(np.ceil(y.max())) + 1
        if x1 < 0 or y1 < 0 or x0 >= w or y0 >= h:
            continue
        x0, y0, x1, y1 = max(x0, 0), max(y0, 0), min(x1, w - 1), min(y1, h - 1)
        gx, gy = np.meshgrid(np.arange(x0, x1 + 1), np.arange(y0, y1 + 1))
        d = (y[1] - y[2]) * (x[0] - x[2]) + (x[2] - x[1]) * (y[0] - y[2])
        if abs(d) < 1e-9:
            continue
        a = ((y[1] - y[2]) * (gx - x[2]) + (x[2] - x[1]) * (gy - y[2])) / d
        b = ((y[2] - y[0]) * (gx - x[2]) + (x[0] - x[2]) * (gy - y[2])) / d
        c = 1 - a - b
        m = (a > -0.02) & (b > -0.02) & (c > -0.02)
        if m.any():
            out[gy[m], gx[m]] = a[m][:, None] * values[t[0]] + b[m][:, None] * values[t[1]] + c[m][:, None] * values[t[2]]
            hit[gy[m], gx[m]] = True
    return out, hit


def brow_on_skin(base, name, w, h):
    """le sopracciglia di MakeHuman sono striscioline appoggiate al viso: si riportano sulla pelle"""
    path = f"{base.data}/eyebrows/{name}/{name}"
    _, evt, faces = read_obj(path + ".obj")
    tri = triangles([f for g in faces.values() for f in g])
    rows, on = [], False
    for line in open(path + ".mhclo"):
        p = line.split()
        if p[:1] == ["verts"]:
            on = True
        elif on and len(p) == 9:
            rows.append([float(x) for x in p])
    r = np.array(rows)
    # la coordinata di pelle di un vertice del corpo (sul viso è una sola)
    uv = np.zeros((len(base.v), 2))
    flat = base.body.reshape(-1, 2)
    uv[flat[:, 0]] = base.vt[flat[:, 1]]
    skin = (uv[r[:, :3].astype(int)] * r[:, 3:6, None]).sum(1)
    img = np.asarray(Image.open(path + ".png").convert("RGBA")).astype(np.float32)[..., 3] / 255
    corners = tri.reshape(-1, 2)
    st, hit = paint_uv(w, h, HEAD, skin[corners[:, 0]], np.arange(len(corners)).reshape(-1, 3), base_vt := evt[corners[:, 1]])
    H, W = img.shape
    px = np.clip((st[..., 0] * W).astype(int), 0, W - 1)
    py = np.clip(((1 - st[..., 1]) * H).astype(int), 0, H - 1)
    return img[py, px] * hit


def masks(base, brow="eyebrow009", w=384, h=720):
    """due tavole affiancate: (sopracciglia, attaccatura, labbra) e (baffi, pizzetto, guance)"""
    flat = base.body.reshape(-1, 2)
    pos, hit = paint_uv(w, h, HEAD, base.vt[flat[:, 1]], np.arange(len(flat)).reshape(-1, 3), base.average[flat[:, 0]])
    b = np.stack(beard(pos), -1) * hit[..., None]
    one = np.stack([brow_on_skin(base, brow, w, h), scalp(pos) * hit, np.zeros((h, w))], -1)
    # si allarga oltre i bordi: lungo le cuciture della pelle non deve restare una riga chiara
    near = ndimage.distance_transform_edt(~hit, return_distances=False, return_indices=True)
    one, b = one[tuple(near)], b[tuple(near)]
    return Image.fromarray((np.clip(np.concatenate([one, b], 1), 0, 1) * 255).astype(np.uint8)), pos, hit
