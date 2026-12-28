"""Com'è fatta ogni persona, oltre al viso (quello lo misura volti.py dalle foto): statura, corporatura, taglio, scarpe.

`taglio` cambia solo quello che si distingue dal taglio di partenza (capelli.py): la direzione, i ricci e la lunghezza
dove la foto non arriva. Sagoma, frangia e colore dei capelli si prendono dalla foto. Chi arriva nuovo va aggiunto qui.
"""

PERSONE = {
    "aleandro-alushi": dict(
        alto=1.72, muscoli=0.5, peso=0.4, staff=True,
        taglio=dict(top=6.0, front=6.0, side=5.0, edge=3.6, back=5.5, nape=3.4, comb=(0.3, 0.55), lift=0.62, weight=0.5, curl=0.55, pitch=3.8, messy=0.8, clump=0.55, points=9, count=2300),
        scarpe=("#e9e6df", "#30343b"), calze="#eceae4",
    ),
    "andrea-maccaferri": dict(
        alto=1.80, muscoli=0.68, peso=0.45,
        taglio=dict(top=4.4, front=4.4, side=2.6, edge=1.2, back=2.6, nape=0.9, comb=(0.1, 0.35), lift=0.75, weight=0.2, curl=0.18, pitch=2.6, messy=0.45, clump=0.45, count=2500),
        scarpe=("#d8cbb0", "#2b2a2c"), calze="#efede7",
    ),
    "cesare-betti": dict(
        alto=1.80, muscoli=0.4, peso=0.35, staff=True,
        taglio=dict(top=7.0, front=6.6, side=4.2, edge=2.2, back=4.6, nape=1.2, comb=(0.25, 0.75), lift=0.5, weight=0.75, curl=0.4, pitch=5.0, messy=0.5, clump=0.6, points=9, count=2300),
        scarpe=("#eceae6", "#9aa3ad"), calze="#ecebe6",
    ),
    "davide-nanni": dict(
        alto=1.73, muscoli=0.68, peso=0.48,
        taglio=dict(top=6.4, front=6.2, side=5.0, edge=2.8, back=4.6, nape=1.4, comb=(0.3, 0.75), lift=0.32, weight=0.85, messy=0.3, clump=0.5, points=8, count=2300),
        scarpe=("#2c3f86", "#67c1d6"), calze="#f0efea",
    ),
    "federico-hrvatin": dict(
        alto=1.80, muscoli=0.5, peso=0.42,
        taglio=dict(top=4.6, front=4.6, side=2.6, edge=1.3, back=3.0, nape=1.0, comb=(0.2, 0.5), lift=0.6, weight=0.45, curl=0.5, pitch=2.7, messy=0.6, clump=0.55, points=9, count=2200),
        scarpe=("#ece5d8", "#d7cdbd"), calze="#1b1c20",
    ),
    "filippo-bertuzzi": dict(
        alto=1.81, muscoli=0.78, peso=0.6,
        taglio=dict(top=3.0, front=3.0, side=1.8, edge=0.9, back=1.8, nape=0.7, comb=(0.35, 0.45), lift=0.32, weight=0.5, messy=0.5, clump=0.4, wide=2.8, count=2500),
        scarpe=("#e8e6e0", "#454b52"), calze="#efeee9",
    ),
    "filippo-corriere": dict(
        alto=1.78, muscoli=0.5, peso=0.35,
        taglio=dict(top=5.6, front=5.2, side=2.2, edge=0.7, back=2.6, nape=0.6, comb=(0.12, 1.0), lift=0.22, weight=0.8, messy=0.2, clump=0.45, points=8, count=2500),
        scarpe=("#e9e7e2", "#2a2d33"), calze="#efeee9",
    ),
    "francesco-carini": dict(
        alto=1.82, muscoli=0.72, peso=0.55,
        taglio=dict(top=4.4, front=4.2, side=2.8, edge=1.4, back=3.0, nape=0.9, comb=(0.1, 0.55), lift=0.6, weight=0.45, curl=0.62, pitch=2.5, messy=0.5, clump=0.65, points=10, count=2100),
        scarpe=("#e8ecec", "#5fa9d6"), calze="#f1f0ec",
    ),
    "francesco-cassanelli": dict(
        alto=1.80, muscoli=0.6, peso=0.62, staff=True,
        taglio=dict(top=2.6, front=2.8, side=1.4, edge=0.7, back=1.6, nape=0.6, comb=(-0.7, 0.05), lift=0.3, weight=0.25, messy=0.12, clump=0.35, wide=2.8, count=2600),
        scarpe=("#f0ece2", "#d9d2c4"), calze="#f1f0ec",
    ),
    "francesco-giordani": dict(
        alto=1.72, muscoli=0.48, peso=0.36,
        taglio=dict(top=6.2, front=5.4, side=3.4, edge=1.6, back=4.4, nape=1.6, comb=(0.1, 0.35), lift=0.85, weight=0.25, curl=0.8, pitch=2.4, messy=0.7, clump=0.65, points=11, count=2100),
        scarpe=("#ecebe7", "#22242a"), calze="#f1f0ec",
    ),
    "gianmarco-tomba": dict(
        alto=1.80, muscoli=0.66, peso=0.8,
        taglio=dict(top=1.9, front=2.0, side=1.0, edge=0.6, back=1.1, nape=0.5, comb=(0.15, 0.5), lift=0.55, weight=0.1, messy=0.4, clump=0.2, points=5, wide=2.4, count=3000),
        scarpe=("#f0ece4", "#e2d8c6"), calze="#f3f2ee",
    ),
    "luca-biolchini": dict(
        alto=1.83, muscoli=0.52, peso=0.42,
        taglio=dict(top=7.0, front=7.4, side=5.6, edge=3.4, back=5.0, nape=1.6, comb=(0.5, 0.25), part=-1.2, lift=0.42, weight=0.75, messy=0.35, clump=0.55, points=8, curl=0.15, pitch=6, count=2200),
        scarpe=("#e4dac6", "#cbbd9f"), calze="#f1f0ec",
    ),
    "marcello-lagna": dict(
        alto=1.80, muscoli=0.6, peso=0.42,
        taglio=dict(top=4.6, front=4.8, side=2.0, edge=0.8, back=2.2, nape=0.6, comb=(0.2, 0.3), lift=0.8, weight=0.15, curl=0.32, pitch=2.8, messy=0.5, clump=0.5, points=8, count=2500),
        scarpe=("#e7e6e2", "#30333a"), calze="#efeee9",
    ),
    "matteo-mazzanti": dict(
        alto=1.92, muscoli=0.6, peso=0.4,
        taglio=dict(top=7.6, front=6.6, side=6.2, edge=4.2, back=6.4, nape=3.2, comb=(0.1, 0.35), lift=0.85, weight=0.35, curl=0.95, pitch=2.6, messy=0.6, clump=0.7, points=12, count=2200, wide=3.8),
        scarpe=("#ecc9c0", "#f2f0ec"), calze="#1b1c20",
    ),
    "samuele-morando": dict(
        alto=1.80, muscoli=0.5, peso=0.38,
        taglio=dict(top=3.6, front=3.6, side=1.0, edge=0.3, back=1.2, nape=0.3, comb=(0.1, 1.0), lift=0.32, weight=0.55, messy=0.3, clump=0.45, points=6, count=2700, wide=3.0),
        scarpe=("#9dbbe0", "#e9edf2"), calze="#f1f0ec",
    ),
    "simone-trisolini": dict(
        alto=1.72, muscoli=0.85, peso=0.6,
        taglio=dict(top=5.0, front=4.6, side=4.2, edge=3.2, back=5.0, nape=3.6, comb=(0.15, 0.3), lift=0.65, weight=0.45, curl=0.6, pitch=2.2, messy=0.55, clump=0.65, points=10, count=2300),
        scarpe=("#ece4d4", "#d6cab4"), calze="#f1f0ec",
    ),
    "simone-venturi": dict(
        alto=1.73, muscoli=0.6, peso=0.45,
        taglio=dict(top=4.4, front=4.8, side=1.8, edge=0.9, back=2.2, nape=0.7, comb=(-0.6, 0.3), lift=0.62, weight=0.3, curl=0.28, pitch=4.0, messy=0.3, clump=0.55, points=8, count=2400),
        scarpe=("#e2742a", "#2c2a2c"), calze="#efeee9",
    ),
    "tommaso-biscarini": dict(
        alto=1.85, muscoli=0.55, peso=0.35,
        taglio=dict(top=5.2, front=5.0, side=3.8, edge=2.6, back=4.2, nape=1.8, comb=(0.3, 0.55), lift=0.5, weight=0.5, curl=0.3, pitch=3.6, messy=0.7, clump=0.5, points=8, count=2300),
        scarpe=("#e9e6df", "#3a3f47"), calze="#efeee9",
    ),
    "tommaso-pedretti": dict(
        alto=1.85, muscoli=0.62, peso=0.38,
        taglio=dict(top=9.0, front=8.4, side=7.4, edge=6.0, back=8.0, nape=6.0, comb=(0.12, 0.45), part=0.0, lift=0.42, weight=0.7, curl=0.7, pitch=6.0, messy=0.4, clump=0.6, points=10, count=2200),
        scarpe=("#e9ece8", "#8fd8c0"), calze="#efeee9",
    ),
    "pietro-venturi": dict(
        alto=1.78, muscoli=0.52, peso=0.4, staff=True,
        taglio=dict(top=3.4, front=3.6, side=1.8, edge=1.0, back=2.0, nape=0.8, comb=(0.05, 0.8), lift=0.45, weight=0.45, messy=0.6, clump=0.55, points=6, count=2300),
        scarpe=("#e9e7e2", "#3a3d44"), calze="#efeee9",
    ),
}
