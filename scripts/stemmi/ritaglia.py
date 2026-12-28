"""Gli stemmi delle squadre, ritagliati per riempire il loro tondo. Gli originali su Supabase restano come sono.

Uso: python scripts/stemmi/ritaglia.py <cartella con gli originali> [solo questo nome]
Gli originali si scaricano dal bucket "media" (teams/<squadra>-<impronta>.<ext>). Escono public/scene/stemmi/<nome>-<sigla>.webp
(la sigla cambia con l'immagine, così sui telefoni non resta in memoria quella vecchia) e src/lib/stemmi.json, che lega
l'impronta del file originale al ritaglio: se una squadra cambia stemma, il sito mostra quello nuovo intero su fondo
bianco finché non lo si aggiunge qui.

Ogni stemma è stato guardato a uno a uno. Tre casi:
- tondo: si taglia esattamente sul suo bordo (centro e raggio in pixel dell'originale);
- fondo: stemma non tondo, il più grande possibile dentro il cerchio senza tagliarlo, sul colore che ha già dietro;
- riempi: come "fondo", ma il fondo dell'originale si cambia, partendo dai bordi, con il colore del contorno dello stemma.
"""
import hashlib
import io
import json
import math
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage
from scipy.spatial import ConvexHull

ROOT = Path(__file__).resolve().parents[2]
OUT = ROOT / "public/scene/stemmi"
ELENCO = ROOT / "src/lib/stemmi.json"
LATO = 448
ARIA = 1.045  # chi non è tondo non tocca il bordo

# impronta: (nome, caso, colore del disco, {opzioni})
#   cerchio=(x, y, r)     centro e raggio; senza, si trova da solo il cerchio più piccolo che contiene lo stemma
#   guarda=(x0, y0, x1, y1)  parte dell'originale da guardare per trovarlo (fuori ci sono resti di schermate)
#   soglia                quanto un pixel deve essere diverso dal fondo per far parte dello stemma
STEMMI = {
    "132662e0": ("csi-sasso-marconi", "fondo", "#ffffff", {}),
    "4b338a26": ("porretta-basket", "riempi", "#1f1d1e", {"soglia": 200, "cerchio": (319, 319, 305)}),
    "1d2b28c1": ("fagians", "fondo", "#1b4d33", {"cerchio": (150, 147, 145)}),
    "42bfc110": ("saragozza-goats", "tondo", "#000000", {"cerchio": (908, 920, 867)}),
    "ed501b5b": ("academy-valsamoggia", "fondo", "#ffffff", {}),
    "eefc18e2": ("csi-castelfranco", "fondo", "#000000", {}),
    "04934e91": ("qsz-basket", "fondo", "#ffffff", {}),
    "c5aea7f7": ("ghepard-2003", "fondo", "#ffffff", {}),
    "725d23f9": ("pgs-bellaria", "fondo", "#ffffff", {}),
    "8264a49f": ("golden-stalla-warriors", "tondo", "#f9d5cd", {"cerchio": (585, 568, 574)}),
    "bdad2f24": ("bolo-state-neptunes", "fondo", "#ffffff", {"guarda": (12, 12, 726, 738)}),
    "b9c63577": ("diablos-basket", "fondo", "#ffffff", {}),
    "e8a19faa": ("walruses-basketball", "fondo", "#000000", {}),
    "e75fdc75": ("savena-bridge", "fondo", "#ffffff", {"guarda": (8, 8, 722, 492)}),
    "be3f352c": ("pallacanestro-felsinea", "fondo", "#24405c", {}),
    "e05838c1": ("brick-team", "fondo", "#ffffff", {}),
    "cd4e0bad": ("hd-bologna-basket", "fondo", "#060505", {"guarda": (20, 30, 740, 690), "soglia": 90}),
    "4fdc70e8": ("libertas-san-felice", "riempi", "#ffffff", {"soglia": 60}),
    "f1397361": ("buono-burger-cmb", "tondo", "#ffffff", {"cerchio": (186, 198, 194)}),
    "7e10e7b4": ("up-calderara", "tondo", "#312783", {"cerchio": (539, 514, 465)}),
    "d44bc360": ("hoopless", "tondo", "#000000", {"cerchio": (593.5, 592.5, 492)}),
    "cde5dc08": ("borgo-boars", "fondo", "#000000", {}),
    "e9f583ad": ("san-biagio-basket", "tondo", "#000000", {"cerchio": (512, 512, 409)}),
    "f940e715": ("jailbreakers", "fondo", "#070e19", {"cerchio": (165, 169, 128)}),
    "f6638fa0": ("zola-vice", "tondo", "#000000", {"cerchio": (324, 355.5, 297)}),
    "03153ae1": ("san-severino", "fondo", "#c3161a", {}),
    "6c016077": ("sasquatch", "fondo", "#ffffff", {}),
    "148f24b5": ("atlas", "fondo", "#f5f5f5", {"cerchio": (329, 337, 264)}),
    "ad0654e5": ("low-lands-boys", "tondo", "#0c1016", {"cerchio": (320, 320.5, 279)}),
    "9ba6078a": ("emmegi", "fondo", "#ff2347", {}),
    "2efaf763": ("imola-basket", "fondo", "#1e0942", {}),
    "a543be88": ("volta-playground", "fondo", "#191818", {"guarda": (30, 30, 1190, 1840)}),
    "c6402cb5": ("late-night-dunk", "fondo", "#ffffff", {}),
    "bdcd9840": ("celtics-monterenzio", "tondo", "#000000", {"cerchio": (500, 500, 474)}),
    "78fcb4d3": ("lovers-medicina", "fondo", "#171717", {"soglia": 80}),
    "0dae5c3b": ("futura-vecchio-stile", "riempi", "#000000", {"soglia": 200, "cerchio": (603, 594, 548)}),
    "be52c472": ("bottego-oaks", "tondo", "#1c1a1b", {"cerchio": (374, 378, 368)}),
    "a31f1ef7": ("bengals", "fondo", "#ffffff", {}),
    "bba092b9": ("tenax", "tondo", "#ffffff", {"cerchio": (46.7, 46.7, 46.3)}),
    "d1ccde98": ("don-orione", "fondo", "#ffffff", {}),
    "bc501390": ("saragozza-libertas", "fondo", "#ffffff", {}),
    "2d99f499": ("east-side-jokers", "riempi", "#0a0809", {"soglia": 200, "cerchio": (214, 217, 180)}),
    "4c617f06": ("avvelenata", "fondo", "#ffffff", {"guarda": (20, 60, 655, 590)}),
    "23a73970": ("guatemelones", "fondo", "#ffffff", {}),
}


def rgb(c):
    return tuple(int(c[i : i + 2], 16) for i in (1, 3, 5))


def cerchio_minimo(punti):
    """Il cerchio più piccolo che contiene tutti i punti."""
    p = np.array(punti, float)
    c = p.mean(0)
    # ci si avvicina a passi sempre più corti al punto più lontano: a questa scala è esatto al pixel
    for i in range(1, 6000):
        lontano = p[np.argmax(((p - c) ** 2).sum(1))]
        c = c + (lontano - c) / (i + 1)
    return c, math.sqrt(((p - c) ** 2).sum(1).max())


def bordo(m):
    """Primo e ultimo pixel di ogni riga: bastano per il cerchio."""
    out = []
    for y in np.where(m.any(1))[0]:
        x = np.where(m[y])[0]
        out += [(x[0], y), (x[-1] + 1, y), (x[0], y + 1), (x[-1] + 1, y + 1)]
    return out


def stemma(file, caso, colore, opz):
    im = Image.open(file).convert("RGBA")
    a = np.asarray(im).astype(int)
    alto, largo = a.shape[:2]
    soglia = opz.get("soglia", 45)
    disco = np.array(rgb(colore))
    trasparente = (a[..., 3] < 20).mean() > 0.05
    # si appoggia lo stemma sul suo disco, così i bordi sfumati prendono il colore giusto
    alfa = a[..., 3:] / 255
    piano = a[..., :3] * alfa + disco * (1 - alfa)

    if caso == "riempi":
        k = max(3, largo // 60)
        fondo = np.median([a[k, k, :3], a[k, -k, :3], a[-k, k, :3], a[-k, -k, :3]], 0)
        uguale = np.abs(a[..., :3] - fondo).max(-1) < soglia
        zone, _ = ndimage.label(uguale)
        fuori = np.isin(zone, [z for z in np.unique(np.concatenate([zone[0], zone[-1], zone[:, 0], zone[:, -1]])) if z])
        # un pixel in più, poi un filo di sfumato: niente orlo chiaro attorno allo stemma
        fuori = ndimage.binary_dilation(fuori, iterations=max(1, largo // 500))
        velo = np.asarray(Image.fromarray((fuori * 255).astype("uint8")).filter(ImageFilter.GaussianBlur(largo / 900)))[..., None] / 255
        piano = piano * (1 - velo) + disco * velo
        dentro = ~fuori
    elif trasparente:
        dentro = a[..., 3] > 60
    else:
        dentro = np.abs(a[..., :3] - disco).max(-1) > soglia

    if "cerchio" in opz:
        cx, cy, r = opz["cerchio"]
    else:
        x0, y0, x1, y1 = opz.get("guarda", (4, 4, largo - 4, alto - 4) if not trasparente else (0, 0, largo, alto))
        m = np.zeros_like(dentro)
        m[y0:y1, x0:x1] = dentro[y0:y1, x0:x1]
        # via i puntini isolati della compressione
        zone, n = ndimage.label(m)
        if n:
            grandi = ndimage.sum(m, zone, range(1, n + 1)) > largo * alto / 40000
            m = np.isin(zone, np.where(grandi)[0] + 1)
        punti = np.array(bordo(m), float)
        punti = punti[ConvexHull(punti).vertices]
        c, r0 = cerchio_minimo(punti)
        ys, xs = np.where(m)
        mezzo = np.array([(xs.min() + xs.max()) / 2, (ys.min() + ys.max()) / 2])
        # le scritte larghe resterebbero alte o basse nel cerchio: si centrano finché costa meno del 4% di grandezza
        for t in np.linspace(1, 0, 41):
            q = c + (mezzo - c) * t
            r = math.sqrt(((punti - q) ** 2).sum(1).max())
            if r <= r0 * 1.04:
                break
        cx, cy = q
        r *= ARIA

    # il fondo dell'originale, quasi del colore del disco, lo diventa del tutto: se no si vede il quadrato
    if caso == "fondo":
        quasi = np.abs(piano - disco).max(-1, keepdims=True)
        piano = disco + (piano - disco) * ((quasi - 8) / 16).clip(0, 1)

    # fuori dall'originale c'è il disco
    foglio = Image.new("RGB", (largo, alto), rgb(colore))
    foglio.paste(Image.fromarray(piano.clip(0, 255).astype("uint8")))
    if "guarda" in opz:
        x0, y0, x1, y1 = opz["guarda"]
        solo = Image.new("RGB", (largo, alto), rgb(colore))
        solo.paste(foglio.crop((x0, y0, x1, y1)), (x0, y0))
        foglio = solo
    pezzo = Image.new("RGB", (math.ceil(2 * r), math.ceil(2 * r)), rgb(colore))
    pezzo.paste(foglio, (round(r - cx), round(r - cy)))
    pezzo = pezzo.resize((LATO, LATO), Image.LANCZOS)
    y, x = np.mgrid[0:LATO, 0:LATO] + 0.5
    tondo = (LATO / 2 - np.hypot(x - LATO / 2, y - LATO / 2)).clip(0, 1)
    pezzo.putalpha(Image.fromarray((tondo * 255).astype("uint8")))
    return pezzo, r


def main():
    origine = Path(sys.argv[1])
    solo = sys.argv[2] if len(sys.argv) > 2 else None
    OUT.mkdir(parents=True, exist_ok=True)
    elenco = json.loads(ELENCO.read_text()) if ELENCO.exists() else {}
    files = {f.stem.rsplit("-", 1)[-1]: f for f in origine.iterdir() if f.suffix in (".png", ".jpg", ".webp")}
    for impronta, (nome, caso, colore, opz) in STEMMI.items():
        if solo and solo != nome:
            continue
        if impronta not in files:
            print(f"manca l'originale di {nome} ({impronta})")
            continue
        im, r = stemma(files[impronta], caso, colore, opz)
        dati = io.BytesIO()
        im.save(dati, "webp", quality=88, method=4)
        elenco[impronta] = f"{nome}-{hashlib.sha1(dati.getvalue()).hexdigest()[:6]}"
        (OUT / f"{elenco[impronta]}.webp").write_bytes(dati.getvalue())
        print(f"{nome}: {caso}, raggio {r:.0f}, {len(dati.getvalue()) // 1024} KB")
    elenco = {k: elenco[k] for k in STEMMI if k in elenco}
    ELENCO.write_text(json.dumps(elenco, indent=2) + "\n")
    nuovi = [f.name for h, f in files.items() if h not in STEMMI]
    if nuovi:
        print("Non ancora ritagliati:", ", ".join(nuovi))
    vecchi = [f.name for f in OUT.glob("*.webp") if f.stem not in elenco.values()]
    if vecchi:
        print("Non servono più, da cancellare a mano:", ", ".join(vecchi))


main()
