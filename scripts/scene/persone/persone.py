"""Le persone che rimettono su il banner della partita: corpi 3D con i tratti di giocatori e staff.

    rembg-env/bin/python scripts/scene/persone/persone.py <cartella dei dati MakeHuman> [slug …]

I dati (corpo, scheletro, tratti, scarpe, pelle: tutti CC0) si scaricano da makehumancommunity.org:
«base.obj», «rig.game_engine.json» e «weights.game_engine.json» dal progetto mpfb2, i «targets» dal progetto
makehuman, «skins», «clothes» ed «eyebrows» dal pacchetto makehuman_system_assets_cc0.zip.

I volti si misurano prima, dalle foto, con volti.py.

Scrive in public/scene/persone: corpo.bin (quello che è uguale per tutti), <slug>.bin (forma, abiti addosso
e capelli di ciascuno), <slug>.webp (il viso), pelle.webp, scarpe.webp. Il disegno è in src/components/scene/people.ts.
"""
import hashlib
import json
import os
import struct
import sys
from multiprocessing import get_context

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import numpy as np
from PIL import Image, ImageFilter
from scipy.spatial import cKDTree

from abiti import Pattern, Solid, carry, dress
from capelli import CUT, Sagoma, grow
from corpo import Base, normals, smooth
from tratti import PERSONE

VOLTI = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../data/private/volti")
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "../../../public/scene/persone")
HIDE_LOW, HIDE_HIGH, SOCK = -2.3, 3.8, -6.25  # busto e piedi nascosti dagli abiti (decimetri, corpo a riposo)
STEP = 21


def pack(path, head, arrays):
    """intestazione JSON con dove sta ogni tabella, poi le tabelle una dopo l'altra (allineate a 4)"""
    body, table = b"", {}
    for name, a in arrays.items():
        a = np.ascontiguousarray(a)
        table[name] = [len(body), a.size, {"uint8": "u8", "uint16": "u16", "float32": "f32"}[a.dtype.name]]
        body += a.tobytes()
        body += b"\0" * (-len(body) % 4)
    text = json.dumps({**head, "tables": table}, separators=(",", ":"), ensure_ascii=False).encode()
    text += b" " * (-len(text) % 4)
    with open(path, "wb") as f:
        f.write(struct.pack("<I", len(text)) + text + body)
    return 4 + len(text) + len(body)


def squeeze(P, block=64):
    """posizioni in un byte per asse: ogni gruppo di vertici vicini ha il suo zero e il suo passo"""
    n = len(P)
    lo, step, q = [], [], np.zeros((n, 3), np.uint8)
    for k in range(0, n, block):
        p = P[k : k + block]
        a, s = p.min(0), np.maximum(np.ptp(p, axis=0) / 255, 1e-7)
        q[k : k + block] = np.round((p - a) / s)
        lo.append(a)
        step.append(s)
    return np.concatenate([np.array(lo), np.array(step)], 1).astype(np.float32), q


def tone(hexa):
    return [round(int(hexa[k : k + 2], 16) / 255, 3) for k in (1, 3, 5)]


def srgb(c):
    return [round(float(x), 3) for x in np.clip(c, 0, 1) ** (1 / 2.2)]


class Kit:
    """quello che è uguale per tutti: quali facce si vedono, coordinate, cuciture"""

    def __init__(self, base):
        self.base = base
        self.head = base.shape(0.6, 0.45, 1.8, {})  # la testa media da cui parte volti.py
        arm = np.array([any(b.startswith(p) for p in ("upperarm", "lowerarm", "hand", "index", "middle", "ring", "pinky", "thumb")) for b in base.bones])
        y = base.v[:, 1]
        arms = base.w[:, arm].sum(1) > 0.5
        hidden = ((y > HIDE_LOW) & (y < HIDE_HIGH) & ~arms) | (y < SOCK)
        T = base.body[~hidden[base.body[:, :, 0]].all(1)]
        self.skin = self.split(T)
        self.eyes = self.split(base.eyes)
        self.shoes = self.split(base.shoe_tri)
        self.shorts = Pattern("pantaloncini", STEP + 1)
        self.tops = {"canotta": Pattern("canotta", STEP), "maglietta": Pattern("maglietta", STEP)}

    @staticmethod
    def split(T):
        """vertici distinti per coppia (posizione, coordinata), vicini tra loro nello stesso gruppo"""
        flat = T.reshape(-1, 2)
        pair, inv = np.unique(flat, axis=0, return_inverse=True)
        return pair, inv.reshape(-1, 3)


def wear(kit, t):
    """una persona vestita, a riposo"""
    base = kit.base
    V = base.shape(t["muscoli"], t["peso"], t["alto"], {})
    if "volto" in t:
        # la testa è quella misurata dalle foto; dal collo in giù comanda la corporatura
        H = kit.head + t["volto"]["d"]
        y = base.average[:, 1]
        join = (y > 6.75) & (y < 7.0) & (abs(base.average[:, 2]) < 0.6)
        H = H + (V[join] - kit.head[join]).mean(0)
        k = smooth(6.45, 7.05, y + 0.25 * smooth(0.6, 1.3, base.average[:, 2]))[:, None]
        V = V * (1 - k) + H * k
        cut = {**CUT, **t["taglio"]}
        V = Sagoma(t["volto"], V, kit).widen(V, base.average, cut["side"], cut["top"])
    joints, _ = base.joints(V)
    staff = bool(t.get("staff"))
    top = kit.tops["maglietta" if staff else "canotta"]
    M, S, _ = dress(base, V, joints, top, kit.shorts, staff)
    shoes = base.wear_shoes(V)
    # la pelle sotto agli abiti rientra di qualche millimetro: piegandosi non deve spuntare
    N = normals(V, base.body[:, :, 0])
    W = V.copy()
    for P, pat in ((M, top), (S, kit.shorts)):
        d, _ = cKDTree(P).query(V)
        rim, _ = cKDTree(P[pat.rim]).query(V)
        W -= N * (0.01 * smooth(0.0, 0.016, rim) * smooth(0.045, 0.02, d))[:, None]
    return V, W, joints, shoes, S, M, top, staff


def shade(kit, V, shoes, S, M, top):
    """luce che arriva a ogni vertice: raggi nella mezza sfera, contro corpo e abiti"""
    base = kit.base
    tri = base.body[:, :, 0]
    big = Solid(V, tri, [-0.66, -0.05, -0.3], [0.66, 1.98, 0.45], 0.01)
    big = big.wrapped(S, kit.shorts.tri)
    shell = big.solid.copy()
    for P, T in ((M, top.tri), (shoes, base.shoe_tri[:, :, 0])):
        for a, b in ((1, 0), (0, 1), (0, 0), (0.33, 0.33), (0.5, 0.5), (0, 0.5), (0.5, 0)):
            k = np.round((P[T[:, 0]] * a + P[T[:, 1]] * b + P[T[:, 2]] * (1 - a - b) - big.lo) / big.h).astype(int)
            ok = ((k >= 0) & (k < shell.shape)).all(1)
            shell[tuple(k[ok].T)] = True
    head = V[base.body_ids][:, 1].max()
    fine = Solid(V, tri, [-0.115, head - 0.33, -0.16], [0.115, head + 0.02, 0.24], 0.0035)
    r = np.random.default_rng(3)
    dirs = r.normal(size=(72, 3))
    dirs /= np.linalg.norm(dirs, axis=1, keepdims=True)

    def march(P, N, solid, lo, h, start, far):
        light = np.zeros(len(P))
        total = np.zeros(len(P))
        for d in dirs:
            c = N @ d
            on = c > 0.05
            free = np.ones(on.sum())
            Q = P[on] + N[on] * start
            for s in np.arange(h, far, h):
                k = np.round((Q + d * s - lo) / h).astype(int)
                ok = ((k >= 0) & (k < solid.shape)).all(1)
                hit = np.zeros(len(Q), bool)
                hit[ok] = solid[tuple(k[ok].T)]
                free = np.where(hit & (free == 1), 0.35 * s / far, free)
            light[on] += free * c[on]
            total[on] += c[on]
        return light / np.maximum(total, 1e-6)

    def ao(P, N):
        a = march(P, N, shell, big.lo, big.h, 0.017, 0.34)
        m = (P[:, 1] > head - 0.3) & (abs(P[:, 0]) < 0.11)
        if m.any():
            a[m] *= march(P[m], N[m], fine.solid, fine.lo, fine.h, 0.0045, 0.075)
        return a

    return ao


_kit = None


def face(slug):
    """quello che volti.py ha misurato dalle foto"""
    z = np.load(f"{VOLTI}/{slug}.npz")
    return {k: z[k] for k in ("d", "cam", "colours", "mask", "box", "cute")}


def one(slug):
    t = {**PERSONE[slug], "volto": face(slug)}
    V, W, joints, shoes, S, M, top, staff = wear(_kit, t)
    lo, q = squeeze(np.concatenate([shoes[_kit.shoes[0][:, 0]], S, M]))
    # pelle e occhi con due byte per asse: con uno le palpebre si accartocciano
    fine = np.round(np.concatenate([W[_kit.skin[0][:, 0]], W[_kit.eyes[0][:, 0]]]).clip(-1, 2.2767) * 20000 + 20000).astype(np.uint16)
    P, light, s = grow(_kit.base, V, t["taglio"], sum(map(ord, slug)), Sagoma(t["volto"], V, _kit))
    skin, hair, iris = t["volto"]["colours"]
    Image.open(f"{VOLTI}/{slug}.png").resize((320, 600), Image.LANCZOS).save(f"{OUT}/{slug}.webp", quality=82, method=6)
    a = P.reshape(-1, 3).min(0)
    b = P.reshape(-1, 3).max(0)
    head = dict(
        slug=slug, top="maglietta" if staff else "canotta", tall=t["alto"], joints=[round(float(x), 4) for x in joints.ravel()],
        skin=srgb(skin), hair=srgb(hair), iris=srgb(iris), shoes=[tone(c) for c in t["scarpe"]], socks=tone(t["calze"]),
        strands=[len(P), P.shape[1]], box=[round(float(x), 5) for x in (*a, *((b - a) / 255))], wide=s["wide"] / 1000,
    )
    size = pack(f"{OUT}/{slug}.bin", head, {"block": lo, "fine": fine, "at": q, "hair": np.round((P - a) / ((b - a) / 255)).astype(np.uint8), "open": (light * 255).astype(np.uint8)})
    return slug, size


def common(kit, data):
    base = kit.base
    t = dict(muscoli=0.6, peso=0.45, alto=1.8)
    V, W, joints, shoes, S, M, top, _ = wear(kit, t)
    _, _, _, shoes2, S2, M2, tee, _ = wear(kit, {**t, "staff": True})
    dark, dark2 = shade(kit, V, shoes, S, M, top), shade(kit, V, shoes2, S2, M2, tee)
    N = normals(V, base.body[:, :, 0])
    skin, eyes, foot = kit.skin[0], kit.eyes[0], kit.shoes[0]
    head = np.zeros((1, len(base.bones)))
    head[0, base.bones.index("head")] = 1
    NS = normals(shoes, base.shoe_tri[:, :, 0])

    def cloth(P, pat):
        T = pat.particle[pat.tri]
        q = np.zeros((pat.count, 3))
        q[pat.particle] = P
        return normals(q, T)[pat.particle]

    legs = carry(base, V, S, ("pelvis", "thigh", "spine_01"), kit.shorts)

    def over(w, P):
        """sotto la vita la maglia si muove con i pantaloncini, che altrimenti la bucano a ogni passo"""
        d, i = cKDTree(S).query(P, k=6)
        q = 1 / (d + 0.004) ** 2
        same = (legs[i] * q[:, :, None]).sum(1) / q.sum(1)[:, None]
        waist = S[:, 1].max()
        k = smooth(waist + 0.02, waist - 0.05, P[:, 1])[:, None]
        w = w * (1 - k) + same * k
        return w / w.sum(1, keepdims=True)

    def still(w, pat):
        """sotto l'ascella la canotta non segue il braccio: altrimenti il giromanica si apre come un'ala"""
        arm = [k for k, b in enumerate(base.bones) if b.startswith("upperarm")]
        w = w.copy()
        w[:, arm] *= smooth(0.31, 0.17, pat.uv[:, 1])[:, None]
        return w / w.sum(1, keepdims=True)

    parts = {
        "skin": (kit.skin[1], skin[:, 0], base.vt[skin[:, 1]], base.w[skin[:, 0]], dark(V[skin[:, 0]], N[skin[:, 0]])),
        "eyes": (kit.eyes[1], eyes[:, 0], base.vt[eyes[:, 1]], np.repeat(head, len(eyes), 0), np.ones(len(eyes))),
        "shoes": (kit.shoes[1], foot[:, 0], base.shoe_vt[foot[:, 1]], base.shoe_w[foot[:, 0]], dark(shoes[foot[:, 0]], NS[foot[:, 0]])),
        "shorts": (kit.shorts.tri, kit.shorts.particle, kit.shorts.uv, legs, dark(S, cloth(S, kit.shorts))),
        "canotta": (top.tri, top.particle, top.uv, over(still(carry(base, V, M, ("pelvis", "spine", "clavicle", "upperarm"), top, 2, 6), top), M), dark(M, cloth(M, top))),
        "maglietta": (tee.tri, tee.particle, tee.uv, over(carry(base, V, M2, ("pelvis", "spine", "clavicle", "upperarm"), tee, 2, 6), M2), dark2(M2, cloth(M2, tee))),
    }
    index, weld, uv, bone, weight, light, side, table = [], [], [], [], [], [], [], {}
    count = 0
    for name, (T, same, st, w, a) in parts.items():
        _, same = np.unique(same, return_inverse=True)
        table[name] = [count, len(same), sum(map(len, index)) * 3, len(T) * 3]
        index.append(T + count)
        weld.append(same)
        uv.append(st)
        best = np.argsort(-w, 1)[:, :4]
        k = np.take_along_axis(w, best, 1)
        k = np.round(k / k.sum(1, keepdims=True) * 255).astype(int)
        k[:, 0] += 255 - k.sum(1)
        bone.append(best)
        weight.append(k)
        light.append(np.clip(a, 0, 1) * 255)
        pat = {"shorts": kit.shorts, "canotta": top, "maglietta": tee}.get(name)
        side.append(pat.side if pat else np.zeros(len(same), int))
        count += len(same)
    u8, u16 = np.uint8, np.uint16
    size = pack(
        f"{OUT}/corpo.bin",
        {"bones": base.bones, "parent": base.parent, "parts": table},
        {
            "index": np.concatenate(index).astype(u16), "weld": np.concatenate(weld).astype(u16), "uv": np.round(np.clip(np.concatenate(uv), 0, 1) * 65535).astype(u16),
            "bone": np.concatenate(bone).astype(u8), "weight": np.concatenate(weight).astype(u8), "light": np.concatenate(light).astype(u8), "side": np.concatenate(side).astype(u8),
        },
    )
    print("corpo.bin", size, {k: v[1] for k, v in table.items()})

    # ---- pelle, scarpe
    Image.open(f"{data}/skins/young_caucasian_male/young_lightskinned_male_diffuse.png").convert("RGB").resize((1024, 1024), Image.LANCZOS).save(f"{OUT}/pelle.webp", quality=74, method=6)
    shoe = np.asarray(Image.open(f"{data}/clothes/shoes06/shoes06_diffuse.png").convert("RGB")).astype(float) / 255
    h, w, _ = shoe.shape
    # via il marchio in punta
    y0, y1, x0, x1 = int(h * 0.925), int(h * 0.99), int(w * 0.44), int(w * 0.56)
    shoe[y0:y1, x0:x1] = shoe[y0:y1, x0 - (x1 - x0) : x0].mean((0, 1)) * (0.9 + 0.2 * np.random.default_rng(1).random((y1 - y0, x1 - x0, 1)))
    lum = shoe.mean(2)
    main = smooth(0.02, 0.12, shoe[..., 2] - shoe[..., 0])
    blur = np.asarray(Image.fromarray((lum * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(14))).astype(float) / 255
    detail = np.clip(0.5 + (lum - blur) * 1.6, 0, 1)
    Image.fromarray((np.stack([detail, main, blur], -1) * 255).astype(np.uint8)).resize((512, 512), Image.LANCZOS).save(f"{OUT}/scarpe.webp", quality=70, method=6)


def main():
    global _kit
    data = sys.argv[1]
    who = sys.argv[2:] or ["corpo", *PERSONE]
    os.makedirs(OUT, exist_ok=True)
    _kit = Kit(Base(data))
    if "corpo" in who:
        common(_kit, data)
    who = [s for s in who if s != "corpo"]
    with get_context("fork").Pool(min(4, max(1, len(who)))) as pool:
        for slug, size in pool.imap_unordered(one, who):
            print(slug, size)
    # il sito deve sapere di chi esiste il modello, e accorgersi quando i file cambiano (i telefoni li tengono una settimana)
    files = sorted(f for f in os.listdir(OUT) if f.endswith((".bin", ".webp")))
    version = hashlib.sha1(b"".join(open(os.path.join(OUT, f), "rb").read() for f in files)).hexdigest()[:8]
    with open(os.path.join(OUT, "../../../src/components/scene/people-list.ts"), "w") as f:
        f.write("/** Chi ha un modello 3D (public/scene/persone). Scritto da scripts/scene/persone/persone.py. */\n")
        f.write(f'export const PEOPLE_VERSION = "{version}";\nexport const PEOPLE: ReadonlySet<string> = new Set([\n')
        f.writelines(f'  "{k[:-4]}",\n' for k in files if k.endswith(".bin") and k != "corpo.bin")
        f.write("]);\n")


if __name__ == "__main__":
    main()
