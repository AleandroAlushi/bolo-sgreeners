/**
 * Personaggi: le teste sono le caricature (public/head-basket/teste), il corpo lo disegna il gioco
 * con la divisa Sgreeners e il colore della pelle preso dalla caricatura.
 */

export type SpecialType =
  | "miracle"
  | "cats"
  | "rock"
  | "burn"
  | "rush"
  | "carry"
  | "surf"
  | "doctor"
  | "bike"
  | "seize"
  | "triple"
  | "climb"
  | "edict"
  | "taser"
  | "slime"
  | "shrink"
  | "timeout"
  | "giant"
  | "maui"
  | "catapult"
  | "fury"
  | "toxic";

export type Role =
  | "Playmaker"
  | "Guardia"
  | "Ala piccola"
  | "Ala grande"
  | "Centro"
  | "Personaggio segreto"
  | "Allenatore"
  | "Vice allenatore"
  | "Dirigente"
  | "Statistiche"
  | "Evil";

export interface Stats {
  /** velocità di corsa */
  speed: number;
  /** altezza del salto */
  jump: number;
  /** precisione al tiro: moltiplica l'errore, quindi più basso è meglio */
  shot: number;
  /** difesa: rubate e stoppate */
  defense: number;
  /** grandezza della testa */
  head: number;
}

export interface CharDef {
  id: string;
  name: string;
  nick: string;
  num: string;
  role: Role;
  /** colore del personaggio (barra della mossa, effetti) */
  color: string;
  move: string;
  desc: string;
  special: SpecialType;
  evil: boolean;
  /** colore della pelle (dalla caricatura) */
  skin: string;
  /** pantaloncini: neri o azzurri, come nelle caricature */
  shorts: "black" | "blue";
  /** la caricatura guarda di lato (verso sinistra nel disegno): si specchia quando corre a destra */
  profile?: boolean;
  /** ritocco della grandezza della testa per i disegni con cappelli larghi */
  headScale?: number;
}

const ROLE_STATS: Record<Role, Stats> = {
  Playmaker: { speed: 1.1, jump: 1, shot: 0.9, defense: 1.08, head: 0.96 },
  Guardia: { speed: 1.05, jump: 1.02, shot: 0.84, defense: 1, head: 0.98 },
  "Ala piccola": { speed: 1.02, jump: 1.08, shot: 0.95, defense: 1, head: 1 },
  "Ala grande": { speed: 0.98, jump: 1.03, shot: 1.03, defense: 1.06, head: 1.04 },
  Centro: { speed: 0.94, jump: 0.99, shot: 1.12, defense: 1.14, head: 1.08 },
  "Personaggio segreto": { speed: 1.08, jump: 1.08, shot: 0.86, defense: 1.08, head: 1 },
  Allenatore: { speed: 1, jump: 1, shot: 0.94, defense: 1.05, head: 1.02 },
  "Vice allenatore": { speed: 0.95, jump: 1.12, shot: 1, defense: 1.1, head: 1.05 },
  Dirigente: { speed: 1, jump: 1, shot: 1, defense: 1.02, head: 1.02 },
  Statistiche: { speed: 1.04, jump: 1.04, shot: 0.92, defense: 0.98, head: 0.98 },
  Evil: { speed: 1.06, jump: 1.04, shot: 0.92, defense: 1.08, head: 1.03 },
};

type Row = [id: string, name: string, nick: string, num: string, role: Role, color: string, move: string, desc: string, special: SpecialType, skin: string, shorts?: "black" | "blue", extra?: Partial<CharDef>];

const ROWS: Row[] = [
  ["simone-trisolini", "Simone Trisolini", "Triso", "00", "Playmaker", "#7cff3a", "Miracolo divino", "Una luce dal cielo sigilla il tuo canestro.", "miracle", "#ecaa82"],
  ["matteo-mazzanti", "Matteo Mazzanti", "Teo", "1", "Centro", "#b58cff", "Carica dei gattini", "Una banda di gatti corre in campo, travolge l'avversario e gli fa perdere palla.", "cats", "#f7a587", "black", { profile: true }],
  ["francesco-carini", "Francesco Carini", "Caro", "2", "Ala piccola", "#ff5a4d", "Masso preistorico", "Il prossimo tiro è un macigno: non si stoppa e non sbaglia.", "rock", "#f9bb96"],
  ["marcello-lagna", "Marcello Lagna", "Marçelo", "3", "Ala piccola", "#8fd3ff", "Asado rovente", "La brace sotto i piedi: l'avversario saltella e non riesce a tirare.", "burn", "#e59c6c"],
  ["andrea-maccaferri", "Andrea Maccaferri", "Macca", "11", "Ala piccola", "#d98b4a", "Stallone impazzito", "Galoppa come un matto, travolge e strappa il pallone.", "rush", "#f7ac8d"],
  ["filippo-bertuzzi", "Filippo Bertuzzi", "Bertuz", "13", "Ala grande", "#7ac74f", "Consegna Deliveroo", "Si fa consegnare il pallone: non glielo rubi e il tiro va a segno.", "carry", "#f5bb96", "blue"],
  ["simone-venturi", "Simone Venturi", "Simo", "14", "Playmaker", "#36c5ff", "Scheggia surfista", "Sale sulla tavola e scatena un'onda che spazza via l'avversario.", "surf", "#fbbb94", "blue"],
  ["luca-biolchini", "Luca Biolchini", "Biolco", "15", "Ala piccola", "#ffd23a", "Anestesia del maratoneta", "Si cura da ogni malus, corre di più e addormenta l'avversario.", "doctor", "#ebaf8d"],
  ["gianmarco-tomba", "Gianmarco Tomba", "Giamma", "18", "Ala grande", "#b7ff3a", "Volata in bici", "Inforca la bici: velocissimo e investe chi ha davanti.", "bike", "#eeb18d", "blue"],
  ["tommaso-pedretti", "Tommaso Pedretti", "Pony", "20", "Centro", "#ff6b6b", "Esproprio fumoso", "Si prende pallone e barra speciale dell'avversario, nel fumo rosso.", "seize", "#f2aa7e", "black", { headScale: 1.05 }],
  ["samuele-morando", "Samuele Morando", "Sammy", "21", "Guardia", "#ffcf40", "Tripla del pirata", "Tira solo da 3. La mossa: tripla perfetta da qualsiasi punto.", "triple", "#f4b28b", "black", { headScale: 1.08 }],
  ["davide-nanni", "Davide Nanni", "Dede", "22", "Playmaker", "#c9b08a", "Scalata", "Tieni premuto salto per arrampicarti fino al ferro.", "climb", "#f1b18d", "blue"],
  ["tommaso-biscarini", "Tommaso Biscarini", "King", "23", "Centro", "#ffd700", "Editto del King", "L'avversario si inchina e il canestro del re si restringe.", "edict", "#fcb791"],
  ["filippo-corriere", "Filippo Corriere", "Speedy", "30", "Playmaker", "#ffef5a", "Taser e Iqos", "Spara una scarica che paralizza e fa cadere la palla.", "taser", "#f5b692"],
  ["federico-hrvatin", "Federico Hrvatin", "Chicco", "32", "Ala piccola", "#d65cff", "Bava di larva", "La metà campo avversaria diventa viscida: si scivola e si salta poco.", "slime", "#f0b78f"],
  ["francesco-giordani", "Francesco Giordani", "J", "9", "Personaggio segreto", "#4de8ff", "Pozione", "La testa dell'avversario si rimpicciolisce.", "shrink", "#f9b58d"],
  ["francesco-cassanelli", "Francesco Cassanelli", "Cassa", "8", "Allenatore", "#19d35e", "Time-out!", "Fischia il time-out: l'avversario resta congelato e perde palla.", "timeout", "#f6b690"],
  ["cesare-betti", "Cesare Betti", "Ceso", "21", "Vice allenatore", "#ff9f1a", "Il gigante col boombox", "Altissimo: per qualche secondo ha la testa enorme e stoppa tutto.", "giant", "#f4b492"],
  ["pietro-venturi", "Pietro Venturi", "Peppo", "", "Dirigente", "#9dff3a", "Maui all'attacco", "Il barboncino Maui attraversa il campo, travolge l'avversario e porta via la palla.", "maui", "#f7b793"],
  ["aleandro-alushi", "Aleandro Alushi", "Aleandro", "69", "Statistiche", "#36c5ff", "Catapulta", "Il prossimo tiro parte dalla catapulta: non si stoppa e va dentro.", "catapult", "#f2b38e"],
  ["francesco-cassanelli-evil", "Cassa evil", "Cassa evil", "8", "Evil", "#ff3b3b", "Furia del trapianto", "Carica a testa bassa e rallenta l'avversario.", "fury", "#f5ad8b"],
  ["cesare-betti-evil", "Cesare evil", "Ceso evil", "21", "Evil", "#9aa39a", "Nube tossica", "Una nube di fumo copre la metà campo avversaria: l'altro si muove a fatica.", "toxic", "#de9176"],
];

export const ROSTER: CharDef[] = ROWS.map(([id, name, nick, num, role, color, move, desc, special, skin, shorts = "black", extra = {}]) => ({
  id,
  name,
  nick,
  num,
  role,
  color,
  move,
  desc,
  special,
  skin,
  shorts,
  evil: role === "Evil",
  ...extra,
}));

export const SECRET_ID = "francesco-giordani";

export const statsOf = (def: CharDef): Stats => ROLE_STATS[def.role];

export const charById = (id: string) => ROSTER.find((c) => c.id === id) ?? ROSTER[0];

/** testa del personaggio, ritagliata dalla caricatura */
export const headSrc = (id: string) => `/head-basket/teste/${id}.webp`;
