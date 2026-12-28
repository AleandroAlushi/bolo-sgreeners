"""La caricatura di Alu a strati, per il mattone in testa (src/components/scene/brick-drop.tsx): il corpo senza testa, la testa
da sola con quattro espressioni e il bernoccolo. Escono in public/scene/mattone.

Uso: data/private/grafiche/rembg-env/bin/python scripts/scene/alu.py
Parte dal disegno di Gemini su fondo magenta, che serve per il contorno, e dalla card (data/private/caricature, non pubblicati).
Le parti nuove (occhi, bocca, bernoccolo) sono disegnate qui, con lo stesso tratto nero della caricatura; sopracciglia e baffi
sono i suoi, spostati. Se la caricatura cambia, vanno rifatte le misure (coordinate "volto": card = 380 + x/2, 60 + y/2).
"""
import subprocess
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
SRC = ROOT / "data/private/caricature"
OUT = ROOT / "public/scene/mattone"
SCALA = 900 / 1080  # come la figurina che si vede sul sito
BOX = (396, 24, 892, 690)  # la testa (con lo spazio per il bernoccolo) nella card

card = np.asarray(Image.open(SRC / "card/aleandro-alushi.jpg").convert("RGB")).astype(float)
alto, largo = card.shape[:2]
V = lambda pts: [(380 + x / 2, 60 + y / 2) for x, y in pts]


def area(pts, sfuma=0.0):
    im = Image.new("L", (largo * 2, alto * 2))
    ImageDraw.Draw(im).polygon([(x * 2, y * 2) for x, y in V(pts)], fill=255)
    im = im.resize((largo, alto), Image.LANCZOS)
    return np.asarray(im.filter(ImageFilter.GaussianBlur(sfuma)) if sfuma else im).astype(float) / 255


# ---- il contorno vero, dal fondo magenta, portato sulla card
magenta = Image.open(SRC / "gemini/aleandro-alushi-magenta.webp").convert("RGB")


def sposta(s, dx, dy):
    return np.asarray(magenta.transform((largo, alto), Image.AFFINE, (1 / s, 0, -dx / s, 0, 1 / s, -dy / s), Image.BICUBIC)).astype(float)


def distanza(s, dx, dy):
    a = sposta(s, dx, dy)[300:660, 480:800]
    return np.abs(a - card[300:660, 480:800]).mean()


passo, meglio = 0.004, (1.2385, 102 - 36 * 1.2385, 77 - 29 * 1.2385)
for giro in range(5):
    prove = [(meglio[0] + i * passo, meglio[1] + j * passo * 500, meglio[2] + k * passo * 500) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1)]
    for _ in range(4):
        nuovo = min(prove, key=lambda p: distanza(*p))
        if nuovo == meglio:
            break
        meglio = nuovo
        prove = [(meglio[0] + i * passo, meglio[1] + j * passo * 500, meglio[2] + k * passo * 500) for i in (-1, 0, 1) for j in (-1, 0, 1) for k in (-1, 0, 1)]
    passo /= 2
print("scala %.4f, scarto medio %.1f" % (meglio[0], distanza(*meglio)))
m = sposta(*meglio)
pieno = 1 - ((np.minimum(m[..., 0], m[..., 2]) - m[..., 1]) / 255 * 1.15).clip(0, 1)

TESTA = area([(0, -20), (1060, -20), (1060, 700), (930, 740), (905, 900), (862, 958), (806, 962), (801, 1010), (785, 1055), (742, 1106), (690, 1150), (664, 1184), (632, 1218), (582, 1243), (530, 1249), (478, 1246), (428, 1228), (398, 1192), (378, 1142), (326, 1104), (281, 1053), (266, 1004), (256, 962), (205, 958), (150, 790), (100, 690), (20, 600)])
testa = pieno * TESTA

# ---- il corpo: al posto della testa lo sfondo della card, che è una sfumatura dall'alto in basso
fondo = np.repeat(np.median(card[:, 2:14], axis=1)[:, None], largo, 1)
via = ndimage.gaussian_filter(ndimage.binary_dilation(testa > 0.03, iterations=4).astype(float), 1.0)
# sotto il mento resta com'era: quando la testa rimbalza in su non si apre un buco
yy = np.arange(alto)[:, None]
via *= 1 - ((yy - (60 + 1100 / 2)) / 14).clip(0, 1)
# gli orecchini e i capelli confinano con catapulta e colletto, che restano
corpo = card * (1 - via[..., None]) + fondo * via[..., None]


# ---- le espressioni
def pelle(img, zona):
    """Riempie la zona con la pelle attorno, senza farsi sporcare dai tratti neri vicini."""
    luce = img.mean(-1)
    nota = (zona < 0.01) & (luce > 150) & (img[..., 0] - img[..., 2] > 45)
    out, fatto = np.zeros_like(img), np.zeros(luce.shape)
    for s in (5, 9, 16, 30, 60):
        w = ndimage.gaussian_filter(nota.astype(float), s)
        v = np.stack([ndimage.gaussian_filter(img[..., k] * nota, s) for k in range(3)], -1) / np.maximum(w, 1e-6)[..., None]
        prendi = (w / 0.12).clip(0, 1) * (1 - fatto)
        out += v * prendi[..., None]
        fatto += prendi
    out /= np.maximum(fatto, 1e-6)[..., None]
    velo = ndimage.gaussian_filter(zona, 1.2)[..., None]
    return img * (1 - velo) + out * velo


def peli(zona):
    """Sopracciglia e baffi: il disegno com'è, con la trasparenza presa da quanto è scuro."""
    luce = card.mean(-1)
    a = ((165 - luce) / 85).clip(0, 1) * area(zona, 0.6)
    return Image.fromarray(np.dstack([np.minimum(card, 90), a * 255]).clip(0, 255).astype("uint8"), "RGBA")


SOPRA_SX = [(246, 694), (252, 650), (300, 606), (425, 612), (480, 636), (478, 682), (390, 683), (300, 684)]
SOPRA_DX = [(566, 640), (620, 610), (740, 602), (796, 640), (800, 684), (740, 676), (650, 676), (572, 684)]
BAFFI = [(350, 1034), (352, 985), (400, 948), (512, 936), (522, 960), (534, 936), (650, 944), (700, 985), (700, 1026), (650, 1012), (540, 1000), (525, 1010), (510, 1002), (400, 1012)]
OCCHIO_SX = [(262, 700), (258, 654), (300, 600), (430, 604), (500, 630), (505, 760), (462, 786), (400, 790), (330, 778), (290, 740)]
OCCHIO_DX = [(545, 640), (610, 604), (745, 596), (788, 642), (786, 700), (764, 760), (690, 790), (600, 782), (545, 765)]
BOCCA = [(380, 1016), (400, 996), (520, 1000), (650, 994), (674, 1012), (650, 1070), (600, 1104), (592, 1136), (520, 1146), (456, 1136), (452, 1104), (404, 1066)]


def svg(dentro):
    """Disegna in coordinate "volto" sulla misura della card."""
    with tempfile.TemporaryDirectory() as d:
        a, b = Path(d) / "a.svg", Path(d) / "b.png"
        a.write_text(f'<svg xmlns="http://www.w3.org/2000/svg" width="{largo}" height="{alto}"><g transform="translate(380 60) scale(.5)" stroke-linecap="round" stroke-linejoin="round" fill="none">{dentro}</g></svg>')
        subprocess.run(["node", "-e", "require('sharp')(process.argv[1],{density:72}).png().toFile(process.argv[2])", str(a), str(b)], check=True, cwd=ROOT)
        return Image.open(b).convert("RGBA")


def gira(im, centro, gradi, dx, dy):
    cx, cy = V([centro])[0]
    return im.rotate(-gradi, Image.BICUBIC, center=(cx, cy), translate=(dx / 2, dy / 2))


NERO = "#0d0a09"
STRIZZATI = f"""<g stroke="{NERO}" stroke-width="15"><path d="M312 690 Q400 700 456 736 Q390 742 318 780"/><path d="M738 690 Q650 700 594 736 Q660 742 732 780"/></g>
<g stroke="#8a4a35" stroke-width="6"><path d="M282 704 Q276 734 288 764M768 704 Q774 734 762 764M500 690 Q510 716 502 742M550 690 Q540 716 548 742"/></g>"""


def occhio(x0, x1, cx, giu):
    # palpebra pesante sopra, occhio al cielo
    s = 1 if x1 > x0 else -1
    forma = f"M{x0} {724 + giu} C{x0 + 34 * s} 690 {x1 - 52 * s} 696 {x1} 744 C{x1 - 40 * s} 772 {x0 + 40 * s} 772 {x0} {724 + giu}Z"
    k = f"k{cx}"
    return f"""<clipPath id="{k}"><path d="{forma}"/></clipPath><path d="{forma}" fill="#fff"/><g clip-path="url(#{k})"><circle cx="{cx}" cy="716" r="30" fill="#5b3a2b" stroke="{NERO}" stroke-width="7"/><circle cx="{cx}" cy="714" r="13" fill="{NERO}"/><circle cx="{cx - 11}" cy="704" r="7" fill="#fff"/></g>
<path d="{forma}" stroke="{NERO}" stroke-width="7"/><path d="M{x0 - 8 * s} {730 + giu} C{x0 + 34 * s} 688 {x1 - 52 * s} 692 {x1 + 5 * s} 748" stroke="{NERO}" stroke-width="13"/><path d="M{x0 + 44 * s} 779 Q{cx} 789 {x1 - 24 * s} 778" stroke="#8a4a35" stroke-width="6"/>"""


FURIOSI = occhio(310, 466, 392, 0) + occhio(740, 584, 658, 0) + f'<path d="M514 668 L505 708M538 668 L547 708" stroke="{NERO}" stroke-width="7"/>'


def urlo(apre):
    giu = 1040 + apre
    forma = f"M398 1020 C446 1000 604 1000 652 1020 C672 {1046 + apre * .3} 640 {giu} 525 {giu + 4} C410 {giu} 378 {1046 + apre * .3} 398 1020Z"
    return f"""<clipPath id="u"><path d="{forma}"/></clipPath><path d="{forma}" stroke="#b9605f" stroke-width="30"/><path d="{forma}" fill="#4b0f14"/>
<g clip-path="url(#u)"><ellipse cx="525" cy="{giu + 6}" rx="82" ry="{18 + apre * .34}" fill="#d9626b"/><path d="M525 {giu - apre * .3} V{giu}" stroke="#a83f4b" stroke-width="6"/><path d="M380 990 H670 V{1030 + apre * .12} Q525 {1046 + apre * .16} 380 {1030 + apre * .12}Z" fill="#fff" stroke="{NERO}" stroke-width="6"/></g>
<path d="{forma}" stroke="{NERO}" stroke-width="10"/>"""


DENTI = f"""<path d="M404 1030 C450 1008 600 1008 646 1030 C662 1062 648 1096 606 1100 L444 1100 C402 1096 388 1062 404 1030Z" fill="#fff" stroke="#b9605f" stroke-width="28"/>
<path d="M404 1030 C450 1008 600 1008 646 1030 C662 1062 648 1096 606 1100 L444 1100 C402 1096 388 1062 404 1030Z" fill="#fff" stroke="{NERO}" stroke-width="10"/>
<path d="M398 1062 Q525 1050 652 1062M448 1020 V1098M486 1014 V1100M525 1012 V1100M564 1014 V1100M602 1020 V1098" stroke="{NERO}" stroke-width="5.5"/>"""


def espressione(occhi, bocca, gradi, giu):
    img = pelle(pelle(card, np.maximum(area(OCCHIO_SX), area(OCCHIO_DX))), area(BOCCA))
    out = Image.fromarray(img.clip(0, 255).astype("uint8")).convert("RGBA")
    out.alpha_composite(svg(occhi + bocca))
    out.alpha_composite(gira(peli(SOPRA_SX), (365, 648), gradi, 6, giu))
    out.alpha_composite(gira(peli(SOPRA_DX), (690, 648), -gradi, -6, giu))
    out.alpha_composite(peli(BAFFI))
    return np.asarray(out.convert("RGB")).astype(float)


BERNOCCOLO = f"""<defs><radialGradient id="b" cx=".42" cy=".22" r=".85"><stop offset="0" stop-color="#ff9a86"/><stop offset=".45" stop-color="#ec6a58"/><stop offset="1" stop-color="#e2a07c"/></radialGradient></defs>
<path d="M412 190 C404 60 436 -58 526 -58 C616 -58 648 60 640 190Z" fill="url(#b)" stroke="{NERO}" stroke-width="11"/>
<path d="M462 30 C464 -4 484 -26 510 -32" stroke="#ffd0c2" stroke-width="10"/>
<g stroke="{NERO}" stroke-width="6" fill="#f3dcb4"><rect x="478" y="8" width="104" height="32" rx="15" transform="rotate(32 530 24)"/><rect x="478" y="8" width="104" height="32" rx="15" transform="rotate(-32 530 24)"/></g>
<g fill="#b98f5e"><circle cx="522" cy="18" r="3"/><circle cx="538" cy="18" r="3"/><circle cx="522" cy="31" r="3"/><circle cx="538" cy="31" r="3"/></g>"""


def salva(rgb, alfa, nome, box, q=84):
    a = np.dstack([rgb, alfa * 255]) if alfa is not None else rgb
    im = Image.fromarray(a.clip(0, 255).astype("uint8")).crop(box)
    im = im.resize((round(im.width * SCALA), round(im.height * SCALA)), Image.LANCZOS)
    im.save(OUT / f"{nome}.webp", quality=q, method=4)
    print(nome, im.size, (OUT / f"{nome}.webp").stat().st_size // 1024, "KB")


OUT.mkdir(parents=True, exist_ok=True)
salva(corpo, None, "corpo", (0, 0, largo, alto), 82)
salva(card, testa, "testa", BOX)
salva(espressione(STRIZZATI, DENTI, 10, 14), testa, "botta", BOX)
salva(espressione(FURIOSI, urlo(108), 15, 10), testa, "urlo", BOX)
salva(espressione(FURIOSI, urlo(46), 15, 10), testa, "sillaba", BOX)
b = np.asarray(svg(BERNOCCOLO)).astype(float)
salva(b[..., :3], b[..., 3] / 255, "bernoccolo", BOX)
