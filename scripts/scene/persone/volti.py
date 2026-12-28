"""I volti, misurati dalle foto invece che regolati a occhio.

    rembg-env/bin/python scripts/scene/persone/volti.py <dati MakeHuman> <foto.json> [--dipingi] [slug …]

`foto.json` dice per ogni persona quali foto usare (percorsi in data/private, mai pubblicate). Un programma di Google
(MediaPipe Face Landmarker, in locale) trova 478 punti su ogni viso. Gli stessi punti si fanno trovare sulla testa 3D disegnata:
così si sa a quale punto della superficie corrisponde ognuno. Poi la testa si deforma finché, vista dalla stessa distanza,
i suoi punti cadono dove stanno quelli della foto: prima con i tratti anatomici di MakeHuman, poi con quel che manca.
Si ridisegna, si rimisura e si corregge ancora due volte, così anche gli errori del programma si annullano.

Con --dipingi rifà solo la tavola del viso e i colori, senza rimisurare. In foto.json, oltre alla foto, si può dire: `pelle`
(il colore, se la foto ha un'altra luce), `tinta` (0…1, quanto fidarsi dei colori della foto), `capelli` e `rosso` (quanto
schiarirli e quanto lasciarli caldi), `occhi` (quanto riaprirli a chi ride), `iride` (il
colore, se la luce della foto lo falsa), `altre` (altre foto della stessa persona, che aiutano solo per la forma) e per ogni
foto `peso`, `senza` ("bocca", "occhi": parti da non guardare, se fa smorfie), `zoom` ("auto" se la foto è ritagliata). E ancora `contrasto`
e `morbido` (vedi paint), `tempie` (quanto chiudere la pelle fra frangia e basette), `chioma` (in quale foto guardare i capelli),
`ritocchi` (tratti di MakeHuman da aggiungere alla fine, per l'espressione: {"mouth/mouth-angles-up": 0.5}), `pupille` (millimetri in
su o in giù), `ciocca` (il colore dei capelli, se la luce lo falsa).

Scrive in data/private/volti: <slug>.npz (di quanto si sposta ogni vertice della testa, colori, posa della foto e sagoma dei
capelli) e <slug>.png, la tavola del viso dipinta (tinta della pelle, sopracciglia, barba, labbra). Le usa persone.py. Le
foto non finiscono nei file pubblicati.
"""
import base64
import io
import json
import os
import subprocess
import sys
import tempfile
from multiprocessing import get_context

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage
from scipy.optimize import least_squares, lsq_linear
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

from corpo import HEAD, Base, masks, normals, paint_uv, smooth

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../..")
OUT = os.path.join(ROOT, "data/private/volti")
PUNTI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "punti.cjs")
SIZE = 900


def landmarks(files, masks=False):
    """i punti del viso di ogni immagine: {file: {w, h, p: 478×3, m, b}}; con masks anche dove sono i capelli"""
    with tempfile.NamedTemporaryFile(suffix=".json") as f:
        subprocess.run(["node", PUNTI, *(["--capelli"] if masks else []), f.name, *files], check=True, stdout=subprocess.DEVNULL)
        return json.load(open(f.name))


class Camera:
    """La macchina fotografica rispetto alla testa: giro (r), spostamento (tx, ty) e distanza, in metri.

    f, cx, cy sono i pixel della foto; k, ox, oy il ritaglio che si disegna (la testa grande nel quadrato).
    """

    def __init__(self, centre, f, cx, cy, r=(0, 0, 0), tx=0.0, ty=0.0, d=1.15, crop=(1.0, 0.0, 0.0), size=SIZE):
        self.c, self.f, self.cx, self.cy = np.array(centre), f, cx, cy
        self.r, self.tx, self.ty, self.d = np.array(r, float), tx, ty, d
        self.crop, self.size = crop, size

    @property
    def R(self):
        return Rotation.from_rotvec(self.r).as_matrix()

    def turned(self, P):
        return (P - self.c) @ self.R.T

    def photo(self, P):
        """in pixel della foto; la terza colonna è la distanza"""
        q = self.turned(P)
        z = self.d - q[:, 2]
        return np.column_stack([self.cx + self.f * (q[:, 0] + self.tx) / z, self.cy - self.f * (q[:, 1] + self.ty) / z, z])

    def see(self, P):
        q = self.photo(P)
        k, ox, oy = self.crop
        return np.column_stack([(q[:, 0] - ox) * k, (q[:, 1] - oy) * k, q[:, 2]])

    def solve(self, P, uv, w):
        """trova giro, spostamento e distanza che portano i punti P sui pixel uv"""

        def off(v):
            c = Camera(self.c, self.f, self.cx, self.cy, v[:3], v[3], v[4], v[5])
            return ((c.photo(P)[:, :2] - uv) * w[:, None]).ravel() * self.d / self.f * 1000

        v = least_squares(off, [*self.r, self.tx, self.ty, self.d], x_scale=[0.1, 0.1, 0.1, 0.02, 0.02, 0.1]).x
        return Camera(self.c, self.f, self.cx, self.cy, v[:3], v[3], v[4], v[5], self.crop, self.size)

    def back(self, uv, z):
        """dal pixel al punto nello spazio della testa, sapendo a che profondità sta (z girata)"""
        q = np.column_stack([(uv[:, 0] - self.cx) * (self.d - z) / self.f - self.tx, -(uv[:, 1] - self.cy) * (self.d - z) / self.f - self.ty, z])
        return q @ self.R + self.c


def raster(P, T, size=SIZE):
    """per ogni pixel: quale triangolo si vede (-1 = nessuno) e in che punto"""
    who = np.full((size, size), -1, np.int32)
    depth = np.full((size, size), np.inf)
    bary = np.zeros((size, size, 3), np.float32)
    A = P[T]
    lo = np.floor(A[:, :, :2].min(1)).astype(int).clip(0, size - 1)
    hi = np.ceil(A[:, :, :2].max(1)).astype(int).clip(0, size - 1)
    x0, y0, x1, y1, x2, y2 = A[:, 0, 0], A[:, 0, 1], A[:, 1, 0], A[:, 1, 1], A[:, 2, 0], A[:, 2, 1]
    det = (y1 - y2) * (x0 - x2) + (x2 - x1) * (y0 - y2)
    for k in np.where(det < -1e-9)[0]:  # y verso il basso: davanti il verso è negativo
        gx, gy = np.meshgrid(np.arange(lo[k, 0], hi[k, 0] + 1), np.arange(lo[k, 1], hi[k, 1] + 1))
        a = ((y1[k] - y2[k]) * (gx - x2[k]) + (x2[k] - x1[k]) * (gy - y2[k])) / det[k]
        b = ((y2[k] - y0[k]) * (gx - x2[k]) + (x0[k] - x2[k]) * (gy - y2[k])) / det[k]
        c = 1 - a - b
        m = (a >= -1e-6) & (b >= -1e-6) & (c >= -1e-6)
        if not m.any():
            continue
        z = a * A[k, 0, 2] + b * A[k, 1, 2] + c * A[k, 2, 2]
        yy, xx = gy[m], gx[m]
        near = z[m] < depth[yy, xx]
        yy, xx = yy[near], xx[near]
        depth[yy, xx] = z[m][near]
        who[yy, xx] = k
        bary[yy, xx] = np.column_stack([a[m][near], b[m][near], c[m][near]])
    return who, bary, depth


class Testa:
    """la testa di MakeHuman e tutto quello che serve per disegnarla"""

    def __init__(self, base):
        self.base = base
        y = base.average[:, 1]
        T = base.body
        self.tri = T[y[T[:, :, 0]].min(1) > 6.35]
        self.eyes = base.eyes
        self.skin = np.asarray(Image.open(f"{base.data}/skins/young_caucasian_male/young_lightskinned_male_diffuse.png").convert("RGB")).astype(np.float32) / 255
        m = np.asarray(masks(base)[0]).astype(np.float32) / 255
        self.brow = m[:, : m.shape[1] // 2, 0]
        self.scalp = m[:, : m.shape[1] // 2, 1]

    def draw(self, V, cam, chart=None, iris=(0.2, 0.14, 0.1), bald=True):
        """disegno semplice con luce da palestra: serve al programma dei punti e a me per confrontare"""
        base = self.base
        T = np.concatenate([self.tri, self.eyes])
        N = normals(V, np.concatenate([base.body[:, :, 0], base.eyes[:, :, 0]]))
        who, bary, _ = raster(cam.see(V), T[:, :, 0], cam.size)
        on = who >= 0
        t, b = T[who[on]], bary[on][:, :, None]
        n = (N[t[:, :, 0]] * b).sum(1)
        n /= np.linalg.norm(n, axis=1, keepdims=True)
        uv = (base.vt[t[:, :, 1]] * b).sum(1)
        pick = lambda img, u, v: img[((1 - v) * img.shape[0]).astype(int).clip(0, img.shape[0] - 1), (u * img.shape[1]).astype(int).clip(0, img.shape[1] - 1)]
        c = pick(self.skin, uv[:, 0], uv[:, 1])
        q = (uv - np.array(HEAD[:2])) / (np.array(HEAD[2:]) - np.array(HEAD[:2]))
        face = (q[:, 0] > 0) & (q[:, 1] > 0) & (q[:, 1] < 1)
        if chart is not None:
            c = np.where(face[:, None], pick(chart, q[:, 0].clip(0, 1), q[:, 1].clip(0, 1)), c)
        else:
            dark = pick(self.brow, q[:, 0].clip(0, 1), q[:, 1].clip(0, 1)) * face * 2.2
            c = c * (1 - 0.8 * dark.clip(0, 1)[:, None])
        if not bald:
            hair = pick(self.scalp, q[:, 0].clip(0, 1), q[:, 1].clip(0, 1)) * face
            c = c * (1 - 0.85 * hair[:, None])
        eye = who[on] >= len(self.tri)
        if eye.any():
            # iride: dov'è rispetto al centro di ciascun occhio, che guarda dritto davanti
            p = (V[t[:, :, 0]] * b).sum(1)
            for s in (0, 1):
                ids = np.unique(self.eyes[s * len(self.eyes) // 2 : (s + 1) * len(self.eyes) // 2, :, 0])
                mid = (V[ids].min(0) + V[ids].max(0)) / 2
                r = np.ptp(V[ids][:, 0]) / 2
                here = eye & (np.sign(p[:, 0]) == np.sign(mid[0]))
                a = np.hypot(p[:, 0] - mid[0], p[:, 1] - mid[1]) / r
                w = np.array([0.8, 0.77, 0.74])[None] * np.ones((len(a), 1))
                w = np.where((a < 0.47)[:, None], np.array(iris)[None], w)
                w = np.where((a < 0.2)[:, None], 0.03, w)
                c = np.where(here[:, None], w, c)
        L1, L2 = np.array([-0.35, 0.75, 0.56]), np.array([0.5, 0.3, 0.8])
        light = 0.42 + 0.55 * (n @ (L1 / np.linalg.norm(L1))).clip(0) + 0.22 * (n @ (L2 / np.linalg.norm(L2))).clip(0)
        img = np.full((cam.size, cam.size, 3), 0.47, np.float32)
        img[on] = (c * light[:, None]).clip(0, 1)
        return img, who, bary


def save(img, path):
    Image.fromarray((img.clip(0, 1) * 255).astype(np.uint8)).save(path)


class Misura:
    def __init__(self, data):
        self.base = Base(data)
        self.t = Testa(self.base)
        self.V0 = self.base.shape(0.6, 0.45, 1.8, {})
        ids = self.base.body_ids
        self.head_ids = ids[self.base.average[ids][:, 1] > 6.35]
        self.centre = np.array([0, np.percentile(self.V0[self.head_ids][:, 1], 45), 0.04])
        flat = self.t.tri.reshape(-1, 2)
        self._uv = (flat, np.arange(len(flat)).reshape(-1, 3))
        self.basis()
        self.anchor()

    def camera(self, distance=1.15):
        return Camera(self.centre, 2900 * distance / 1.15, SIZE / 2, SIZE / 2, d=distance)

    def basis(self):
        """i tratti di MakeHuman, uno per lato dove si può; in metri"""
        self.names, cols = [], []
        for d in ("nose", "head", "mouth", "chin", "eyes", "cheek", "forehead", "eyebrows"):
            for f in sorted(os.listdir(f"{self.base.data}/targets/{d}")):
                n = f"{d}/{f[:-7]}"
                if "age" in n or "scale-depth" in n and d == "head":
                    continue
                self.names.append(n)
                cols.append(self.base.target(n) / 10)
        self.B = np.array(cols)  # m × vertici × 3

    def anchor(self):
        """a che punto della superficie sta ognuno dei 478 punti, sulla testa media disegnata"""
        cam = self.camera()
        img, who, bary = self.t.draw(self.V0, cam, bald=False)
        with tempfile.TemporaryDirectory() as d:
            save(img, f"{d}/media.png")
            save(img, "/tmp/media.png")
            p = np.array(next(iter(landmarks([f"{d}/media.png"]).values()))["p"])
        T = np.concatenate([self.t.tri, self.t.eyes])[:, :, 0]
        ys, xs = np.where((who >= 0) & (who < len(self.t.tri)))
        tree = cKDTree(np.column_stack([xs, ys]))
        d, i = tree.query(p[:468, :2])
        self.tri_at = T[who[ys[i], xs[i]]]
        self.bary_at = bary[ys[i], xs[i]]
        self.seen0 = p
        self.off = d
        print("punti sulla testa media: distanza massima dal viso %.1f px" % d.max())

    def points(self, V):
        return (V[self.tri_at] * self.bary_at[:, :, None]).sum(1)

    # ---------------------------------------------------------------- forma
    def fit(self, fotos, rounds=3, log=print):
        """La testa che, fotografata come nelle foto, ha i punti dove li ha la persona. La prima foto è la principale: da lei
        vengono anche i colori. Con più foto le distorsioni di uno scatto si annullano con gli altri, e se la testa è girata
        in modo diverso si misura anche la profondità."""
        X0 = self.points(self.V0)
        z0 = -self.seen0[:468, 2] * 1.15 / 2900  # profondità secondo il programma, in metri, sulla testa media
        V = self.V0
        shots = [Scatto(self, f, X0) for f in fotos]
        W = shots[0].W if len(shots) == 1 else np.sum([q.W for q in shots], 0)
        BA = (self.B[:, self.tri_at] * self.bary_at[None, :, :, None]).sum(2)  # m × 468 × 3
        near, fine = self.kernel(X0), self.kernel(X0[FINE], 0.0062)
        for k in range(rounds):
            for step in range(3):
                X = self.points(V)
                depth = []
                for q in shots:
                    q.place(X, auto=k > 0 and step == 0, log=log)
                    mp = q.cam.back(q.goal, -q.p[:, 2] * q.cam.d / q.cam.f)
                    depth.append((mp[:, 2] - mp[:, 2].mean()) - (z0 - z0.mean()))
                deep = depth[0]
                # in profondità il programma esagera, soprattutto sul naso
                guess = X0[:, 2] + 0.3 * (deep - np.average(deep, weights=W)).clip(-0.012, 0.012)
                if len(shots) == 1:
                    cam = shots[0].cam
                    Y = cam.back(shots[0].goal, cam.turned(X)[:, 2])
                    Y[:, 2] = guess
                else:
                    Y = meet(shots, X, guess)
                D = Y - X0
                # metà di quel che è storto è vero, metà è errore di misura
                D = D * 0.65 + 0.35 * mirrored(D)
                w3 = np.column_stack([W, W, 0.45 * W])
                A = np.concatenate([(BA * w3[None]).reshape(len(BA), -1).T * 1000, np.eye(len(BA)) * 1.1])
                c = lsq_linear(A, np.concatenate([(D * w3).ravel() * 1000, np.zeros(len(BA))]), (0, 1.0), max_iter=60).x
                V = self.V0 + np.tensordot(c, self.B, 1)
                rest = D - (self.points(V) - X0)
                rest[:, 2] *= 0.6
                V = V + self.spread(near, rest, W)
                # palpebre, labbra e narici sono piccole: un secondo passaggio più fine, solo lì
                rest = (D - (self.points(V) - X0)) * [1, 1, 0.25]
                V = V + self.spread(fine, rest[FINE], np.full(len(FINE), 1.5), eyes=False)
            # si disegna la testa trovata nella stessa posa, si rimisura e si corregge
            for n, q in enumerate(shots if k < rounds - 1 else shots[:1]):
                q.cam.crop = crop(q.p)
                q.chart = self.chart(V, q.cam, q.foto)
                if k == rounds - 1:
                    break
                img, _, _ = self.t.draw(V, q.cam, q.chart["albedo"], iris=(0.23, 0.17, 0.13))
                seen = self.again(img)
                if seen is None:
                    log("   la testa disegnata non viene riconosciuta: questa foto resta com'è")
                    continue
                e = q.p[:, :2] - (seen[:468, :2] / q.cam.crop[0] + np.array(q.cam.crop[1:]))
                log("   giro %d%s: scarto medio %.1f mm" % (k + 1, "" if len(shots) == 1 else " foto %d (a %.2f m)" % (n + 1, q.cam.d), np.average(np.linalg.norm(e, axis=1), weights=q.W) * q.cam.d / q.cam.f * 1000))
                q.goal = q.goal + 0.8 * e
        return V, shots, c

    def again(self, img):
        with tempfile.TemporaryDirectory() as d:
            save(img, f"{d}/x.png")
            r = next(iter(landmarks([f"{d}/x.png"]).values()))
        return r and np.array(r["p"])

    def kernel(self, X0, s=0.017):
        """quanto ogni vertice della testa sente ogni punto misurato"""
        g = lambda A, B: np.exp(-((A[:, None] - B[None]) ** 2).sum(2) / s**2)
        ids = np.where((self.V0[:, 1] > self.centre[1] - 0.2))[0]
        return ids, g(self.V0[ids], X0), g(X0, X0)

    def spread(self, near, rest, W, eyes=True):
        ids, K, G = near
        a = np.linalg.solve(G + np.diag(0.35 / np.maximum(W, 0.05)), rest)
        out = np.zeros_like(self.V0)
        out[ids] = K @ a
        # gli occhi si spostano interi, non si deformano
        half = len(self.base.eyes) // 2
        for k in (0, 1):
            e = np.unique(self.base.eyes[k * half : (k + 1) * half, :, 0])
            out[e] = out[e].mean(0) if eyes else 0
        return out

    # ---------------------------------------------------------------- tavola del viso
    def chart(self, V, cam, foto, w=384, h=720):
        """la foto riportata sulla pelle distesa, senza la sua luce"""
        base = self.base
        flat, tri = self._uv
        N = normals(V, base.body[:, :, 0])
        both, hit = paint_uv(w, h, HEAD, base.vt[flat[:, 1]], tri, np.concatenate([V[flat[:, 0]], N[flat[:, 0]]], 1))
        P, n = both[..., :3].reshape(-1, 3).astype(float), both[..., 3:].reshape(-1, 3).astype(float)
        n /= np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-6)
        n = n @ cam.R.T
        q = cam.see(P)
        _, _, depth = raster(cam.see(V), np.concatenate([self.t.tri, base.eyes])[:, :, 0])
        xi, yi = q[:, 0].round().astype(int).clip(0, SIZE - 1), q[:, 1].round().astype(int).clip(0, SIZE - 1)
        seen = (q[:, 2] < depth[yi, xi] + 0.004) * smooth(0.12, 0.45, n[:, 2]) * hit.reshape(-1)
        rgb = self.sample(foto, cam, P)
        hair, face = self.mask(foto, cam, P)
        return self.unlit(rgb.reshape(h, w, 3), n.reshape(h, w, 3), seen.reshape(h, w), hair.reshape(h, w), face.reshape(h, w), P.reshape(h, w, 3), foto)

    def sample(self, foto, cam, P):
        q = cam.photo(P)
        img, k = foto["img"], foto["k"]
        return np.column_stack([ndimage.map_coordinates(img[..., c], [q[:, 1] * k, q[:, 0] * k], order=1, mode="nearest") for c in range(3)])

    def mask(self, foto, cam, P):
        q = cam.photo(P)
        x, y, l = foto["punti"]["riquadro"]
        m = foto["maschera"]
        at = [(q[:, 1] - y) / l * m.shape[0], (q[:, 0] - x) / l * m.shape[1]]
        return tuple(ndimage.map_coordinates(m[..., c], at, order=1, mode="nearest") for c in (0, 1))

    def unlit(self, rgb, n, seen, hair, face, P, foto):
        """toglie la luce della palestra: la si indovina da come la pelle schiarisce girando attorno al viso"""
        lin = rgb.clip(0.002, 1) ** 2.2
        L = lin @ np.array([0.3, 0.6, 0.1])
        x, y, z = n[..., 0], n[..., 1], n[..., 2]
        S = np.stack([np.ones_like(x), x, y, z, x * y, y * z, x * z, x * x - y * y, 3 * z * z - 1], -1)
        skin = (seen > 0.35) & (hair < 0.15) & (face > 0.6)
        A, b = S[skin], L[skin]
        w = np.ones(len(b))
        for _ in range(25):
            c = np.linalg.solve((A * w[:, None]).T @ A + np.diag([1e-3] + [len(b) * 0.004] * 8), (A * w[:, None]).T @ b)
            e = b - A @ c
            s = np.median(np.abs(e)) * 1.5 + 1e-4
            # la pelle è il chiaro: peli e ombre stanno sotto e contano poco
            w = np.where(e < 0, 1 / (1 + (e / s) ** 2) ** 1.5, 1 / (1 + (e / (2 * s)) ** 2))
        shade = (S @ c).clip(np.median(b) * 0.3)
        flat = lin / (shade / np.median(shade[skin]))[..., None]
        tone = np.median(flat[skin & (np.abs(flat @ np.array([0.3, 0.6, 0.1]) / np.median(shade[skin]) - 1) < 0.15)], 0)
        c = dict(flat=flat, tone=tone, seen=seen, hair=hair, face=face)
        # la tinta dei capelli e degli occhi, rispetto a quella della pelle: così la luce della foto non conta
        c["hairtone"], c["iris"] = self.tints(foto, tone * np.median(shade[skin]) / np.median(b))
        c["albedo"] = self.finish(c, tone)
        return c

    def tints(self, foto, tone):
        r = foto["punti"]
        x, y, l = r["riquadro"]
        m = foto["maschera"]
        size = m.shape[0]
        k = foto["k"]
        im = Image.fromarray((foto["img"] * 255).astype(np.uint8)).crop([round(v * k) for v in (x, y, x + l, y + l)]).resize((size, size), Image.LANCZOS)
        lin = (np.asarray(im) / 255.0) ** 2.2
        inside = ndimage.minimum_filter(m[..., 0], 25) > 0.9
        hair = lin[inside] if inside.sum() > 500 else lin[m[..., 0] > 0.8]
        lum = hair @ LUM
        hair = hair[(lum > np.percentile(lum, 30)) & (lum < np.percentile(lum, 92))].mean(0)
        p = np.array(r["p"])
        out = []
        for mid, ring in ((468, range(469, 473)), (473, range(474, 478))):
            rad = np.linalg.norm(p[list(ring), :2] - p[mid, :2], axis=1).mean()
            yy, xx = np.mgrid[0 : foto["img"].shape[0], 0 : foto["img"].shape[1]]
            d = np.hypot(xx - p[mid, 0] * k, yy - p[mid, 1] * k) / (rad * k)
            # la metà bassa dell'iride: sopra ci sono le ciglia
            on = (d > 0.45) & (d < 0.85) & (yy > p[mid, 1] * k)
            q = foto["img"][on].clip(0, 1) ** 2.2
            out.append(np.median(q, 0) if len(q) else tone * 0.1)
        return hair / tone, np.mean(out, 0) / tone

    def zones(self, h=720, w=384):
        """sulla testa media: dove possono crescere sopracciglia e barba, dove sono labbra e cute"""
        if not hasattr(self, "_zones"):
            flat, tri = self._uv
            A = self.base.average
            pos, hit = paint_uv(w, h, HEAD, self.base.vt[flat[:, 1]], tri, np.concatenate([A[flat[:, 0]], self.V0[flat[:, 0]]], 1))
            a, v = pos[..., :3], pos[..., 3:].astype(float)
            X = self.points(self.V0)
            near = lambda ids, r: smooth(r, r * 0.45, cKDTree(X[ids]).query(v.reshape(-1, 3))[0].reshape(h, w)) * hit
            brow = near(BROWS, 0.013)
            low = smooth(7.86, 7.7, a[..., 1]) * smooth(0.2, 0.5, a[..., 2])
            lip = np.zeros((h, w))
            im = Image.new("L", (w, h))
            uv = (self.base.vt[self.uv_of(self.tri_at)] * self.bary_at[:, :, None]).sum(1)
            q = np.column_stack([(uv[:, 0] - HEAD[0]) / (HEAD[2] - HEAD[0]) * w, (1 - (uv[:, 1] - HEAD[1]) / (HEAD[3] - HEAD[1])) * h])
            ImageDraw.Draw(im).polygon([tuple(t) for t in q[LIPS[:20][:11] + LIPS[11:20][::-1]]], fill=255)
            lip = ndimage.gaussian_filter(np.asarray(im) / 255.0, 1.2)
            m = np.asarray(masks(self.base)[0]).astype(float) / 255
            s = self.t.skin.shape
            u0, v0, u1, v1 = HEAD
            box = Image.fromarray((self.t.skin * 255).astype(np.uint8)).crop([round(u0 * s[1]), round((1 - v1) * s[0]), round(u1 * s[1]), round((1 - v0) * s[0])]).resize((w, h), Image.LANCZOS)
            ear = smooth(0.78, 0.84, abs(a[..., 0])) * smooth(8.5, 8.4, a[..., 1]) * smooth(7.3, 7.4, a[..., 1]) * smooth(-0.35, -0.2, a[..., 2]) * smooth(0.55, 0.45, a[..., 2])
            jaw = low * (1 - lip) * smooth(0.55, 0.75, a[..., 2]) * smooth(6.95, 7.1, a[..., 1])
            self._zones = dict(pelo=np.maximum(brow, low * (1 - lip)), ciglia=brow, labbra=lip, cute=m[:, :w, 1] * (1 - ear), orecchie=ear, barba=jaw), (np.asarray(box) / 255.0) ** 2.2, hit
        return self._zones

    def uv_of(self, T):
        """la coordinata di pelle dei vertici di questi triangoli (sul viso ce n'è una sola)"""
        if not hasattr(self, "_vt"):
            self._vt = np.zeros(len(self.base.v), int)
            f = self.base.body.reshape(-1, 2)
            self._vt[f[:, 0]] = f[:, 1]
        return self._vt[T]

    def finish(self, c, target, hair=None, who={}):
        """tavola finita, in sRGB: il viso dipinto, e i capelli dove ci sono"""
        zone, skin, hit = self.zones()
        hair = c["hairtone"] * target if hair is None else hair
        out = paint(c, zone, skin, target, hair, who)
        # sotto le ciocche la testa ha il colore dei capelli; dove la foto fa vedere la pelle (stempiature) resta pelle
        sure = ndimage.gaussian_filter((c["seen"] > 0.4).astype(float), 3)
        sure = smooth(0.35, 0.75, sure)
        there = ndimage.gaussian_filter(c["hair"], 1.0) * sure + zone["cute"] * (1 - sure)
        # macchie staccate dall'attaccatura: sono sbavature ai bordi della foto
        spots, _ = ndimage.label(there > 0.3)
        real = np.unique(spots[zone["cute"] > 0.9])
        big = np.bincount(spots.ravel()) > 1500
        there = there * (np.isin(spots, [q for q in real if q and big[q]]) | (there <= 0.3))
        # fra l'attaccatura e la frangia non restano righe di pelle: la fronte lì è coperta
        R = who.get("tempie", 13)
        shut = ndimage.grey_closing(there, structure=np.where(np.hypot(*np.mgrid[-R : R + 1, -R : R + 1]) <= R, 0.0, -9.0))
        there = np.maximum(there, shut) * (1 - zone["orecchie"])
        c["cute"] = there
        k = smooth(0.25, 0.85, there)[..., None]
        out = out * (1 - k) + hair * 0.55 * k
        away, near = ndimage.distance_transform_edt(~hit, return_indices=True)
        # nello stesso riquadro della pelle distesa c'è anche un pezzo di mano: lontano dalla testa resta pelle
        out = np.where(away[..., None] < 7, out[tuple(near)], target * skin / PELLE)
        return (out.clip(0, 1) ** (1 / 2.2)).astype(np.float32)


LUM = np.array([0.3, 0.6, 0.1])
PELLE = np.array([0.80, 0.47, 0.31])  # la pelle di MakeHuman (lineare), a cui si dà la tinta di ognuno: lo stesso numero è in people.ts


# la pelle media delle foto fatte in palestra, che la luce verde spegne, e com'è davvero
PALESTRA = np.array([0.338, 0.250, 0.179])
VERA = np.array([0.525, 0.296, 0.204])


def lin(hexa):
    return (np.array([int(hexa[k : k + 2], 16) for k in (1, 3, 5)]) / 255) ** 2.2


def colours(c, who):
    """pelle, capelli e occhi com'erano alla luce giusta (lineari). Per le foto fatte altrove la pelle si sceglie a mano (`pelle`)"""
    skin = who.get("pelle")
    target = lin(skin) if skin else VERA * (c["tone"] / PALESTRA) ** 0.7
    eye = c["iris"] * c["tone"]
    # i capelli prendono molta luce calda dai fari del sito: si parte da un colore più spento
    hair = c["hairtone"] * target * who.get("capelli", 1)
    hair = lin(who["ciocca"]) if "ciocca" in who else hair @ LUM + (hair - hair @ LUM) * who.get("rosso", 0.68)
    eye = lin(who["iride"]) if "iride" in who else (eye * (1.25 if skin else 1.7)).clip(0.006, 0.4)
    return target, hair, eye


def fill(img, w, s):
    """sfuma i valori conosciuti, senza farsi sporcare da quelli che non si conoscono"""
    k = ndimage.gaussian_filter(w, s)
    if img.ndim == 2:
        return ndimage.gaussian_filter(img * w, s) / np.maximum(k, 1e-4), k
    return np.stack([ndimage.gaussian_filter(img[..., c] * w, s) for c in range(3)], -1) / np.maximum(k, 1e-4)[..., None], k


class Scatto:
    """una foto della persona: i suoi punti, quanto valgono, e dov'era la macchina"""

    def __init__(self, m, foto, X0):
        r = foto["punti"]
        self.foto, self.p = foto, np.array(r["p"])[:468]
        self.W = weights() * foto["peso"]
        # chi ride o fa smorfie: la sua bocca (e le guance attorno) o i suoi occhi non contano
        for name, ids, wide in (("bocca", LIPS, 0.034), ("occhi", EYES, 0.02)):
            if foto["senza"] and name in foto["senza"]:
                d = cKDTree(X0[ids]).query(X0)[0]
                self.W = self.W * (1 - 0.97 * np.exp(-((d / wide) ** 2)))
        p = self.p
        # chi nella foto ride strizza gli occhi: `occhi` dice quanto riaprirli
        if foto["occhi"] != 1:
            for ring, inner, outer in ((EYES[:16], 133, 33), (EYES[16:], 362, 263)):
                a, b = p[outer, :2], p[inner, :2]
                n = np.array([-(b - a)[1], (b - a)[0]]) / np.linalg.norm(b - a)
                h = (p[ring, :2] - a) @ n
                p[ring, :2] += np.outer(h * (foto["occhi"] - 1), n)
        self.goal = p[:, :2].copy()
        self.chart = None
        self.cam = Camera(m.centre, foto["f"], r["w"] / 2, r["h"] / 2)
        self.cam.d = self.cam.f * 0.092 / np.linalg.norm(p[263, :2] - p[33, :2])

    def place(self, X, auto=False, log=print):
        self.cam = self.cam.solve(X, self.goal, self.W)
        if not (auto and self.foto["zoom"] == "auto"):
            return
        # una foto ritagliata inganna: si prova da quale distanza le proporzioni tornano meglio con le altre foto
        best = None
        for z in (1, 1.2, 1.4, 1.7, 2.0, 2.5, 3.2, 4.2, 5.5):
            cam = Camera(self.cam.c, self.foto["f"] * z, self.cam.cx, self.cam.cy, self.cam.r, self.cam.tx, self.cam.ty, self.cam.d * self.foto["f"] * z / self.cam.f, self.cam.crop, self.cam.size).solve(X, self.goal, self.W)
            e = np.average(((cam.photo(X)[:, :2] - self.goal) ** 2).sum(1), weights=self.W) ** 0.5 * cam.d / cam.f * 1000
            if best is None or e < best[0] - 0.02:
                best = (e, z, cam)
        self.cam = best[2]
        log("   foto ritagliata: ingrandita %.1f volte, da %.2f m (scarto %.2f mm)" % (best[1], self.cam.d, best[0]))


def meet(shots, X, guess):
    """il punto dove si incontrano gli sguardi delle macchine, foto per foto; dove non basta vale la profondità supposta"""
    A = np.zeros((468, 3, 3))
    b = np.zeros((468, 3))
    for q in shots:
        cam = q.cam
        eye = np.array([-cam.tx, -cam.ty, cam.d]) @ cam.R + cam.c
        ray = cam.back(q.goal, np.zeros(468)) - eye
        ray /= np.linalg.norm(ray, axis=1, keepdims=True)
        # un punto dalla parte nascosta del viso conta poco
        n = X - cam.c
        front = smooth(-0.15, 0.35, ((n / np.linalg.norm(n, axis=1, keepdims=True)) @ cam.R.T)[:, 2])
        P = (np.eye(3) - ray[:, :, None] * ray[:, None, :]) * (q.W * (0.05 + 0.95 * front))[:, None, None]
        A += P
        b += (P @ eye[:, None])[:, :, 0]
    k = 0.06 * np.trace(A, axis1=1, axis2=2)
    A[:, 2, 2] += k
    b[:, 2] += k * guess
    return np.linalg.solve(A, b[:, :, None])[:, :, 0]


def paint(c, zone, skin, target, hairtone, who):
    """La tavola del viso, dipinta: tinta della pelle, dove sta più scura o più rossa, sopracciglia, barba, labbra.

    c: quello che ha dato la foto; zone: {pelo, labbra, cute} sulla testa media; skin: la pelle di MakeHuman nello stesso
    riquadro; target e hairtone: il colore di pelle e capelli (lineari); who: le regolazioni di foto.json (`tinta`: quanto fidarsi delle
    tinte della foto, poco se la luce era colorata). Pori, brufoli e luce della foto restano fuori.
    """
    tint = who.get("tinta", 1)
    r = c["flat"] / c["tone"]
    known = (c["seen"] * smooth(0.45, 0.8, c["face"]) * smooth(0.35, 0.1, c["hair"])).astype(float)
    # i bordi del viso sono visti di striscio: ci si fida solo di quel che sta un po' dentro
    known = np.minimum(known, ndimage.gaussian_filter(ndimage.minimum_filter(known, 5), 2))
    L = r @ LUM
    # il chiaro della pelle attorno a ogni punto: la media di quelli che non sono pelo
    top, k = fill(L, known * smooth(0.62, 0.9, L), 9)
    wide, _ = fill(L, known * smooth(0.62, 0.9, L), 40)
    top = np.where(k > 0.02, top, wide).clip(0.6, 1.5)
    dark = (1 - ndimage.median_filter(L, 3) / top).clip(0, 1)
    # nei e brufoli: macchie piccole e isolate, lontano da sopracciglia e barba
    calm = ndimage.grey_opening(dark, size=(9, 9))
    dark = np.where(zone["pelo"] > 0.3, dark, np.maximum(calm, dark * 0.45 + calm * 0.2))
    dark = dark * smooth(0.03, 0.12, dark)
    # `morbido` stende la barba rada, che a chiazze sembra sporco; `contrasto` riporta su i tratti di una foto slavata
    if "morbido" in who:
        rest = zone["pelo"] * (1 - zone["ciglia"]) * (1 - ndimage.gaussian_filter(zone["labbra"], 6)).clip(0, 1)
        dark = dark * (1 - rest) + ndimage.gaussian_filter(dark, who["morbido"]) * rest
    dark = 1 - (1 - dark) ** who.get("contrasto", 1)
    chroma = r / np.maximum(L, 0.05)[..., None]
    chroma = np.stack([ndimage.median_filter(chroma[..., q], 7) for q in range(3)], -1)
    soft, _ = fill(chroma, known * smooth(0.3, 0.6, L), 7)
    lips, _ = fill(chroma, known, 2.5)
    soft = 1 + (soft - 1) * tint * 0.85
    soft = soft * (1 - zone["labbra"][..., None]) + (1 + (lips - 1) * tint if tint >= 0.5 else np.array([1.08, 0.76, 0.76])) * zone["labbra"][..., None]
    top = 1 + (top - 1) * 0.5
    # destra e sinistra: quel che resta della luce di lato si toglie mescolandole
    even = lambda q: 0.5 * q + 0.5 * q[::-1]
    cover = ndimage.gaussian_filter((known > 0.4).astype(float), 5)
    whole = np.maximum(cover, 1e-4) + np.maximum(cover[::-1], 1e-4)
    mixd = lambda q: (q * cover.reshape(cover.shape + (1,) * (q.ndim - 2)) + q[::-1] * cover[::-1].reshape(cover.shape + (1,) * (q.ndim - 2))) / whole.reshape(cover.shape + (1,) * (q.ndim - 2))
    top, soft = 0.4 * top + 0.6 * mixd(top), 0.5 * soft + 0.5 * mixd(soft)
    # l'interno delle labbra nella foto non si vede: prende il loro colore, più scuro
    k = np.maximum(smooth(0.25, 0.75, cover), zone["labbra"])[..., None]
    inner = zone["labbra"] * smooth(0.5, 0.15, known)
    soft = soft * (1 - 0.35 * inner[..., None])
    base = skin / PELLE
    base = 1 + (base - 1) * 0.55
    face = soft * top[..., None] * k + base * (1 - k)
    # la barba continua verso le orecchie anche dove la foto la vede di striscio
    beard, sure = fill(dark, known, 9)
    beyond = beard * smooth(0.0, 0.05, sure) * zone["barba"] * 0.85
    d = np.maximum(dark * k[..., 0], beyond * (1 - k[..., 0]))[..., None]
    # un pelo è scuro quanto i capelli; un'ombra è solo pelle più scura
    hair = zone["pelo"][..., None]
    out = target * face * (1 - d) ** 1.08 + hairtone * 0.5 * d * hair
    return out


def crop(p):
    """il quadrato di foto con tutta la testa, come (ingrandimento, x, y)"""
    lo, hi = p[:, :2].min(0), p[:, :2].max(0)
    side = (hi - lo).max() * 1.9
    mid = (lo + hi) / 2 - np.array([0, 0.12 * side])
    return SIZE / side, mid[0] - side / 2, mid[1] - side / 2


def load(slug, who):
    """una foto, i suoi punti e la maschera dei capelli"""
    path = os.path.join(ROOT, "data/private", who["foto"])
    r = next(iter(landmarks([path], True).values()))
    im = Image.open(path).convert("RGBA")
    # la foto si guarda alla misura a cui serve: il viso alto circa 700 pixel
    face = np.ptp(np.array(r["p"])[:, 1])
    k = min(1, 700 / face)
    im = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
    back = Image.new("RGBA", im.size, (138, 144, 136, 255))
    back.alpha_composite(im)
    mask = np.asarray(Image.open(io.BytesIO(base64.b64decode(r["maschera"]))).convert("RGB")).astype(np.float32) / 255
    return dict(slug=slug, punti=r, img=np.asarray(back.convert("RGB")).astype(np.float32) / 255, k=k, maschera=mask, f=0.955 * min(r["w"], r["h"]) * (who["zoom"] if isinstance(who.get("zoom"), (int, float)) else 1), zoom=who.get("zoom"), occhi=who.get("occhi", 1), peso=who.get("peso", 1), senza=who.get("senza"))


# quanto conta ogni punto: contorno del viso meno preciso, occhi naso e bocca di più
OVAL = [10, 338, 297, 332, 284, 251, 389, 356, 454, 323, 361, 288, 397, 365, 379, 378, 400, 377, 152, 148, 176, 149, 150, 136, 172, 58, 132, 93, 234, 127, 162, 21, 54, 103, 67, 109]
LIPS = [61, 146, 91, 181, 84, 17, 314, 405, 321, 375, 291, 185, 40, 39, 37, 0, 267, 269, 270, 409, 78, 95, 88, 178, 87, 14, 317, 402, 318, 324, 308, 191, 80, 81, 82, 13, 312, 311, 310, 415]
EYES = [33, 7, 163, 144, 145, 153, 154, 155, 133, 173, 157, 158, 159, 160, 161, 246, 263, 249, 390, 373, 374, 380, 381, 382, 362, 398, 384, 385, 386, 387, 388, 466]
BROWS = [70, 63, 105, 66, 107, 55, 65, 52, 53, 46, 300, 293, 334, 296, 336, 285, 295, 282, 283, 276]
NOSE = [1, 2, 98, 327, 168, 6, 197, 195, 5, 4, 48, 278, 64, 294, 129, 358, 219, 439, 115, 344, 220, 440, 45, 275]

# il contorno delle labbra, prima sotto e poi sopra, è nei primi 20 di LIPS
FINE = [*EYES, *LIPS, 2, 98, 327, 64, 294, 129, 358]
PAIRS = None


def mirrored(D):
    """lo stesso spostamento visto allo specchio (i punti di destra e sinistra si corrispondono)"""
    M = D[PAIRS].copy()
    M[:, 0] *= -1
    return M


def weights():
    w = np.full(468, 0.7)
    w[OVAL] = 0.6
    # la fronte sotto i capelli non si vede: il programma la immagina
    w[[10, 338, 297, 332, 284, 251, 21, 54, 103, 67, 109, 162, 389, 127, 356]] = 0.12
    w[LIPS], w[EYES], w[NOSE], w[BROWS] = 1.2, 1.5, 1.2, 0.3
    return w


_m = None


def one(job):
    slug, who = job
    m = _m
    lines = []
    # la principale, e le altre che aiutano solo a trovare la forma
    V, shots, c = m.fit([load(slug, w) for w in (who, *who.get("altre", []))], log=lines.append)
    foto, cam, chart = shots[0].foto, shots[0].cam, shots[0].chart
    target, hair, eye = colours(chart, who)
    chart["albedo"] = m.finish(chart, target, hair, who)
    # l'espressione si aggiusta alla fine: la pittura è già sulla pelle e si muove con lei
    for name, k in who.get("ritocchi", {}).items():
        V = V + m.base.morph(name, k) / 10
    if "pupille" in who:
        V[np.unique(m.base.eyes[:, :, 0]), 1] += who["pupille"] / 1000
    k, ox, oy = cam.crop
    ph = Image.fromarray((foto["img"] * 255).astype(np.uint8)).crop([round(v * foto["k"]) for v in (ox, oy, ox + SIZE / k, oy + SIZE / k)]).resize((SIZE, SIZE), Image.LANCZOS)
    row = [np.asarray(ph) / 255]
    for yaw in (0, 40, 85):
        turn = Camera(cam.c, cam.f, cam.cx, cam.cy, (Rotation.from_euler("y", yaw, degrees=True) * Rotation.from_rotvec(cam.r)).as_rotvec(), cam.tx, cam.ty, cam.d, cam.crop)
        row.append(m.t.draw(V, turn, chart["albedo"], iris=eye ** (1 / 2.2))[0])
    save(np.concatenate(row, 1), f"/tmp/volti/{slug}.png")
    # la chioma si può guardare in un'altra delle foto, se nella principale la testa è inclinata
    top = shots[who.get("chioma", 0)]
    cam, foto = top.cam, top.foto
    np.savez_compressed(f"{OUT}/{slug}.npz", d=(V - m.V0).astype(np.float32), **{q: np.asarray(chart[q], np.float32) for q in ("flat", "tone", "seen", "hair", "face", "hairtone", "iris", "cute")}, cam=[*cam.c, *cam.r, cam.tx, cam.ty, cam.d, cam.f, cam.cx, cam.cy], colours=[target, hair, eye], mask=(np.asarray(foto["maschera"])[..., :2] * 255).astype(np.uint8), box=foto["punti"]["riquadro"])
    Image.fromarray((chart["albedo"] * 255).astype(np.uint8)).save(f"{OUT}/{slug}.png")
    return slug, lines, cam.d


def main():
    global PAIRS, _m
    m = _m = Misura(sys.argv[1])
    X = m.points(m.V0)
    PAIRS = cKDTree(X * [-1, 1, 1]).query(X)[1]
    who = json.load(open(sys.argv[2]))
    os.makedirs(OUT, exist_ok=True)
    if "--dipingi" in sys.argv:
        for slug in [a for a in sys.argv[3:] if a[0] != "-"] or who:
            z = dict(np.load(f"{OUT}/{slug}.npz"))
            z["colours"] = colours(z, who[slug])
            Image.fromarray((m.finish(z, *z["colours"][:2], who[slug]) * 255).astype(np.uint8)).save(f"{OUT}/{slug}.png")
            np.savez_compressed(f"{OUT}/{slug}.npz", **z)
        return
    os.makedirs("/tmp/volti", exist_ok=True)
    with get_context("fork").Pool(3) as pool:
        for slug, lines, d in pool.imap_unordered(one, [(s, who[s]) for s in sys.argv[3:] or who]):
            print(slug, "distanza %.2f" % d, *lines, sep="  ", flush=True)


if __name__ == "__main__":
    main()
