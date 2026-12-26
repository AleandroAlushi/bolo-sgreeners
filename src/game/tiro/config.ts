import json from "./game-config.json";

/**
 * Numeri, prezzi e testi del gioco stanno in game-config.json, così si cambiano senza toccare il codice.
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
  /** paste (o punti della sfida) per un canestro */
  valore: number;
  /** dove sta la zona verde sulla barra della forza, 0…1 */
  forza: number;
  /** da dove si tira, in gradi: 0 è di fronte al canestro */
  angoli: number[];
}
export interface Variant {
  nome: string;
  testo: string;
  perfetto?: number;
  buono?: number;
  /** secondi di cui il momento giusto si sposta, a caso, a ogni tiro */
  vento?: number;
  /** a che punto della guida il pallone sparisce (0…1) */
  buio?: number;
  /** secondi di cui le zone vanno avanti e indietro */
  oscilla?: number;
}
export type PlaceId = "cortile" | "palestra" | "itaca" | "tetti" | "ponte";
export interface Place {
  id: PlaceId;
  nome: string;
  testo: string;
  prezzo: number;
  moltiplica: number;
  variante: Variant;
}
export type CourtPart = "retina" | "tabellone" | "luci" | "tribune" | "pubblico";
export interface CourtUpgrade {
  id: CourtPart;
  nome: string;
  livelli: string[];
  prezzi: number[];
  effetto: string;
  perfetti?: number;
  buono?: number;
  canestri?: number;
}
export type SkillId = "precisione" | "raggio" | "fuoco" | "ricarica";
export interface Skill {
  id: SkillId;
  nome: string;
  testo: string;
  passo: number;
  prezzo: number;
}
export type ItemKind = "pallone" | "divisa" | "scarpe" | "testa" | "esultanza";
export interface Item {
  id: string;
  tipo: ItemKind;
  nome: string;
  prezzo: number;
  colori?: string[];
  paste?: number;
  ricarica?: number;
  fuoco?: number;
}
export interface Computer {
  id: string;
  nome: string;
  /** di quanto sbaglia di solito, in secondi */
  errore: number;
  distanze: string[];
}

export const CONFIG = json;
export const DISTANCES: Distance[] = json.distanze;
export const PLACES = json.campetti as Place[];
export const COURT = json.campetto as CourtUpgrade[];
export const SKILLS = json.abilita as Skill[];
export const ITEMS = json.oggetti as Item[];
export const COMPUTERS: Computer[] = json.bolo.computer;

export const byId = <T extends { id: string }>(list: T[], id: string): T => list.find((x) => x.id === id) ?? list[0];

/** la guida finisce un po' dopo il momento giusto: arrivati in fondo il tiro parte da solo, in ritardo */
export const METER = 1.34;
/** un tocco più corto di così è una finta: il pallone resta in mano */
export const FAKE = 0.09;
/** secondi fra un tiro e il pallone nuovo in mano, senza miglioramenti */
export const READY = 0.5;
