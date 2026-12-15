/**
 * I personaggi. Per aggiungerne uno: metti la testa in public/head-basket/teste/<id>.webp
 * (sfondo trasparente, tagliata al collo) e aggiungi una riga qui sotto.
 *
 * velocità e salto: 1 = normale. energia: resistenza, 1 = normale (più alta = si stanca meno).
 * I valori partono dal ruolo (i playmaker corrono di più, i centri saltano di più).
 */

export type Personal =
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

export interface Character {
  id: string;
  name: string;
  nick: string;
  num: string;
  role: string;
  /** colore del personaggio (effetti, barra della mossa) */
  color: string;
  /** colore della pelle, dalla caricatura (per il corpo) */
  skin: string;
  /** divisa: nera (quella di sempre) o bianca da trasferta (fase 2) */
  kit: "black" | "white";
  speed: number;
  jump: number;
  energy: number;
  /** mossa personale (le battute della squadra) */
  move: Personal;
  moveName: string;
  moveText: string;
  /** la caricatura guarda di lato (a sinistra nel disegno) */
  profile?: boolean;
  /** si sblocca vincendo (J) o con l'easter egg della pagina Staff (evil) */
  lock?: "secret" | "evil";
}

/** valori di partenza per ruolo: [velocità, salto, energia] */
const ROLE: Record<string, [number, number, number]> = {
  Playmaker: [1.1, 0.96, 1.05],
  Guardia: [1.05, 1, 1],
  "Ala piccola": [1.02, 1.03, 1],
  "Ala grande": [0.97, 1.07, 0.98],
  Centro: [0.92, 1.12, 0.95],
  Allenatore: [0.98, 1, 1.05],
  "Vice allenatore": [0.95, 1.1, 1],
  Dirigente: [1, 0.98, 1.05],
  Statistiche: [1.03, 1, 1],
  "Personaggio segreto": [1.08, 1.08, 1.08],
  Evil: [1.05, 1.05, 1.05],
};

type Row = [id: string, name: string, nick: string, num: string, role: string, color: string, skin: string, move: Personal, moveName: string, moveText: string, extra?: Partial<Character>];

// prettier-ignore
const ROWS: Row[] = [
  ["simone-trisolini", "Simone Trisolini", "Triso", "00", "Playmaker", "#7cff3a", "#ecaa82", "miracle", "Miracolo divino", "Una luce dal cielo sigilla il tuo canestro."],
  ["matteo-mazzanti", "Matteo Mazzanti", "Teo", "1", "Centro", "#b58cff", "#f7a587", "cats", "Carica dei gattini", "Una banda di gatti travolge l'avversario e gli fa perdere palla.", { profile: true }],
  ["francesco-carini", "Francesco Carini", "Caro", "2", "Ala piccola", "#ff5a4d", "#f9bb96", "rock", "Masso preistorico", "Il prossimo tiro è un macigno: non si stoppa e non sbaglia."],
  ["marcello-lagna", "Marcello Lagna", "Marçelo", "3", "Ala piccola", "#8fd3ff", "#e59c6c", "burn", "Asado rovente", "La brace sotto i piedi: l'avversario saltella e non riesce a tirare."],
  ["andrea-maccaferri", "Andrea Maccaferri", "Macca", "11", "Ala piccola", "#d98b4a", "#f7ac8d", "rush", "Stallone impazzito", "Galoppa come un matto, travolge e strappa il pallone."],
  ["filippo-bertuzzi", "Filippo Bertuzzi", "Bertuz", "13", "Ala grande", "#7ac74f", "#f5bb96", "carry", "Consegna Deliveroo", "Si fa consegnare il pallone: non glielo rubi e il tiro va a segno."],
  ["simone-venturi", "Simone Venturi", "Simo", "14", "Playmaker", "#36c5ff", "#fbbb94", "surf", "Scheggia surfista", "Sale sulla tavola e scatena un'onda che spazza via l'avversario."],
  ["luca-biolchini", "Luca Biolchini", "Biolco", "15", "Ala piccola", "#ffd23a", "#ebaf8d", "doctor", "Anestesia del maratoneta", "Si cura, corre di più e addormenta l'avversario."],
  ["gianmarco-tomba", "Gianmarco Tomba", "Giamma", "18", "Ala grande", "#b7ff3a", "#eeb18d", "bike", "Volata in bici", "Inforca la bici: velocissimo e investe chi ha davanti."],
  ["tommaso-pedretti", "Tommaso Pedretti", "Pony", "20", "Centro", "#ff6b6b", "#f2aa7e", "seize", "Esproprio fumoso", "Si prende pallone ed energia dell'avversario, nel fumo rosso."],
  ["samuele-morando", "Samuele Morando", "Sammy", "21", "Guardia", "#ffcf40", "#f4b28b", "triple", "Tripla del pirata", "Tripla perfetta da qualsiasi punto."],
  ["davide-nanni", "Davide Nanni", "Dede", "22", "Playmaker", "#c9b08a", "#f1b18d", "climb", "Scalata", "Tieni premuto salto per arrampicarti fino al ferro."],
  ["tommaso-biscarini", "Tommaso Biscarini", "King", "23", "Centro", "#ffd700", "#fcb791", "edict", "Editto del King", "L'avversario si inchina e il canestro del re si restringe."],
  ["filippo-corriere", "Filippo Corriere", "Speedy", "30", "Playmaker", "#ffef5a", "#f5b692", "taser", "Taser e Iqos", "Una scarica paralizza l'avversario e gli fa cadere la palla."],
  ["federico-hrvatin", "Federico Hrvatin", "Chicco", "32", "Ala piccola", "#d65cff", "#f0b78f", "slime", "Bava di larva", "La metà campo avversaria diventa viscida."],
  ["francesco-giordani", "Francesco Giordani", "J", "9", "Personaggio segreto", "#4de8ff", "#f9b58d", "shrink", "Pozione", "La testa dell'avversario si rimpicciolisce.", { lock: "secret" }],
  ["francesco-cassanelli", "Francesco Cassanelli", "Cassa", "8", "Allenatore", "#19d35e", "#f6b690", "timeout", "Time-out!", "L'avversario resta congelato e perde palla."],
  ["cesare-betti", "Cesare Betti", "Ceso", "21", "Vice allenatore", "#ff9f1a", "#f4b492", "giant", "Il gigante col boombox", "Per qualche secondo ha la testa enorme e stoppa tutto."],
  ["pietro-venturi", "Pietro Venturi", "Peppo", "", "Dirigente", "#9dff3a", "#f7b793", "maui", "Maui all'attacco", "Il barboncino Maui travolge l'avversario e porta via la palla."],
  ["aleandro-alushi", "Aleandro Alushi", "Aleandro", "69", "Statistiche", "#36c5ff", "#f2b38e", "catapult", "Catapulta", "Il prossimo tiro parte dalla catapulta: non si stoppa e va dentro."],
  ["francesco-cassanelli-evil", "Cassa evil", "Cassa evil", "8", "Evil", "#ff3b3b", "#f5ad8b", "fury", "Furia del trapianto", "Carica a testa bassa e rallenta l'avversario.", { lock: "evil" }],
  ["cesare-betti-evil", "Cesare evil", "Ceso evil", "21", "Evil", "#9aa39a", "#de9176", "toxic", "Nube tossica", "Una nube di fumo rallenta l'avversario.", { lock: "evil" }],
];

export const CHARACTERS: Character[] = ROWS.map(([id, name, nick, num, role, color, skin, move, moveName, moveText, extra]) => {
  const [speed, jump, energy] = ROLE[role] ?? [1, 1, 1];
  return { id, name, nick, num, role, color, skin, kit: "black", speed, jump, energy, move, moveName, moveText, ...extra };
});

export const characterById = (id: string) => CHARACTERS.find((c) => c.id === id) ?? CHARACTERS[0];

export const headSrc = (id: string) => `/head-basket/teste/${id}.webp`;
