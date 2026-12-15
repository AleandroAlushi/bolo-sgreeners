/**
 * Tipi condivisi della simulazione: i comandi (dati, uguali per persone e computer) e gli eventi
 * (cose da far vedere o sentire: la simulazione non disegna e non suona niente).
 */

export type Side = 0 | 1;

/** comandi di un giocatore in un passo: tasti tenuti e tasti appena premuti */
export interface Input {
  left: boolean;
  right: boolean;
  /** salto tenuto (lasciando presto si salta meno) */
  jump: boolean;
  /** appena premuti in questo passo */
  jumpPressed: boolean;
  handPressed: boolean;
  dashPressed: boolean;
  powerPressed: boolean;
  movePressed: boolean;
  /** cambio: indice del giocatore della panchina che entra (−1: nessun cambio) */
  subTo: number;
}

export const NO_INPUT: Input = {
  left: false,
  right: false,
  jump: false,
  jumpPressed: false,
  handPressed: false,
  dashPressed: false,
  powerPressed: false,
  movePressed: false,
  subTo: -1,
};

export type SoundName =
  | "whistle"
  | "buzzer"
  | "dribble"
  | "jump"
  | "shot"
  | "swish"
  | "net"
  | "rim"
  | "board"
  | "bounce"
  | "dunk"
  | "block"
  | "steal"
  | "miss"
  | "dash"
  | "catch"
  | "crowd"
  | "special"
  | "freeze"
  | "poof"
  | "confuse"
  | "boom"
  | "zap"
  | "cat"
  | "bark"
  | "wave"
  | "holy"
  | "sub";

export type GameEvent =
  | { k: "sound"; name: SoundName; vol?: number }
  | { k: "banner"; text: string; color?: string; big?: boolean }
  | { k: "score"; side: Side; pts: number; kind: "jump" | "dunk"; swish: boolean; x: number; y: number }
  | { k: "net"; side: Side; power: number }
  | { k: "shake"; power: number }
  | { k: "slowmo"; time: number }
  | { k: "zoom"; x: number; y: number; time: number }
  | { k: "burst"; x: number; y: number; color: string; n: number }
  /** energia spesa (per il "-N" sopra la testa) */
  | { k: "spend"; side: Side; amount: number }
  /** lampo bianco: rubata, stoppata */
  | { k: "flash"; x: number; y: number }
  /** superpotere usato (lampo del colore del potere) */
  | { k: "power"; side: Side; color: string }
  | { k: "explosion"; x: number; y: number }
  | { k: "smoke"; x: number; y: number; red?: boolean };
