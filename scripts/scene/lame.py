"""I giocatori dentro le lame di vetro della Home, tinti con i colori delle grafiche Instagram. Il vetro lo disegna bridge-gl.ts.

Uso: data/private/grafiche/rembg-env/bin/python scripts/scene/lame.py
Le foto di partenza sono gli scontorni in data/private/grafiche/giocatori (non pubblicati); escono public/scene/lame/<slug>.webp.
Chi arriva nuovo si aggiunge a CHI: file, altezza della figura (1 = tutta la lama), centro x e cima y (in frazioni).
"""
from pathlib import Path
import numpy as np
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data/private/grafiche/giocatori"
OUT = ROOT / "public/scene/lame"
W, H = 256, 860
CHI = {
    "matteo-mazzanti": ("foto-partita/matteo-mazzanti/matteo-mazzanti-3", 0.92, 0.52, 0.07),
    "andrea-maccaferri": ("foto-partita/andrea-maccaferri/andrea-maccaferri-2", 0.92, 0.50, 0.07),
    "marcello-lagna": ("foto-partita/marcello-lagna/marcello-lagna-1", 0.86, 0.55, 0.07),
    "simone-venturi": ("foto-partita/simone-venturi/simone-venturi-1", 0.92, 0.52, 0.13),
    "federico-hrvatin": ("foto-partita/federico-hrvatin/federico-hrvatin-2", 0.92, 0.50, 0.08),
    "filippo-corriere": ("foto-partita/filippo-corriere/filippo-corriere-1", 0.74, 0.50, 0.13),
    "francesco-carini": ("foto-partita/francesco-carini/francesco-carini-2", 0.95, 0.52, 0.07),
    "davide-nanni": ("foto-partita/davide-nanni/davide-nanni-4", 0.70, 0.88, 0.17),
    "gianmarco-tomba": ("foto-partita/gianmarco-tomba/gianmarco-tomba-3", 0.92, 0.55, 0.08),
    "luca-biolchini": ("foto-partita/luca-biolchini/luca-biolchini-2", 0.92, 0.52, 0.08),
    "samuele-morando": ("foto-partita/samuele-morando/samuele-morando-1", 0.90, 0.58, 0.10),
    "francesco-cassanelli": ("foto-partita/francesco-cassanelli/francesco-cassanelli-3", 0.54, 0.49, 0.12),
    "tommaso-pedretti": ("foto-partita/tommaso-pedretti/tommaso-pedretti-3", 0.92, 0.52, 0.12),
    "filippo-bertuzzi": ("foto-partita/filippo-bertuzzi/filippo-bertuzzi-1", 1.05, 0.52, 0.06),
    "tommaso-biscarini": ("foto-partita/tommaso-biscarini/tommaso-biscarini-1", 0.60, 0.50, 0.15),
}
STOPS = [(0.0, "#3a86df"), (0.2, "#4fd0ea"), (0.42, "#43cd7e"), (0.64, "#b9d23c"), (0.82, "#e79a34"), (1.0, "#c96d1c")]


def ramp():
    ys = np.linspace(0, 1, H)
    col = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for _, c in STOPS])
    return np.stack([np.interp(ys, [s for s, _ in STOPS], col[:, k]) for k in range(3)], 1)[:, None, :]


def lama(name, spec):
    file, tall, cx, top = spec
    im = Image.open(SRC / f"{file}.png").convert("RGBA")
    im = im.crop(im.getchannel("A").point(lambda a: 255 if a > 40 else 0).getbbox())
    h = round(H * tall)
    im = im.resize((round(im.width * h / im.height), h), Image.LANCZOS)
    layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    layer.paste(im, (round(W * cx - im.width / 2), round(H * top)))
    a = np.asarray(layer).astype(np.float32) / 255
    alpha = a[..., 3:]
    # chi è tagliato in vita svanisce nella luce, senza il taglio netto
    end = top + tall
    if end < 0.97:
        alpha = alpha * np.clip((end - np.linspace(0, 1, H)) / 0.13, 0, 1)[:, None, None]
    g = (a[..., :3] @ np.array([0.35, 0.5, 0.15], np.float32))[..., None]
    on = g[alpha > 0.6]
    lo, hi = np.percentile(on, 3), np.percentile(on, 97)
    g = np.clip((g - lo) / max(hi - lo, 0.05), 0, 1) ** 0.86
    y = np.linspace(0, 1, H)[:, None, None]
    tint = ramp()
    # la figura prende la tinta della lama; le luci alte tendono al bianco
    body = tint * (0.09 + 1.12 * g) + np.clip(g - 0.55, 0, 1) * 0.95
    # un filo di luce sul bordo la stacca dal vetro
    A = Image.fromarray((alpha[..., 0] * 255).astype(np.uint8))
    rim = np.asarray(A).astype(np.float32) / 255 - np.asarray(A.filter(ImageFilter.GaussianBlur(5))).astype(np.float32) / 255
    body += tint * np.clip(rim, 0, 1)[..., None] * 0.8
    alpha = alpha * np.clip((1 - y) / 0.16, 0, 1)
    out = np.concatenate([np.clip(body, 0, 1), alpha], 2)
    Image.fromarray((out * 255).astype(np.uint8), "RGBA").save(OUT / f"{name}.webp", quality=60, method=6, alpha_quality=60)


OUT.mkdir(parents=True, exist_ok=True)
for n, s in CHI.items():
    lama(n, s)
    print(n, (OUT / f"{n}.webp").stat().st_size // 1024, "KB")
