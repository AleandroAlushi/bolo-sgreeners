import json from "./game-config.json";

/**
 * I numeri e i testi del gioco stanno in game-config.json, così si cambiano senza toccare il codice.
 * Cosa vuol dire ogni voce: docs/note/gioco-tiro.md.
 */
export interface Distance {
  id: string;
  nome: string;
  /** dal centro del ferro */
  metri: number;
  /** secondi da quando si preme al momento giusto per lasciare */
  tempo: number;
  /** quanto si può sbagliare, prima o dopo, in secondi */
  perfetto: number;
  buono: number;
  /** da dove si tira, in gradi: 0 è di fronte al canestro */
  angoli: number[];
}
export const CONFIG = json;
export const DISTANCES: Distance[] = json.distanze;

/** la guida finisce un po' dopo il momento giusto: arrivati in fondo il tiro parte da solo, in ritardo */
export const METER = 1.34;
/** un tocco più corto di così è una finta: il pallone resta in mano */
export const FAKE = 0.09;
