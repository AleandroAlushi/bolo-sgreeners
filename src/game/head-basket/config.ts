/**
 * Misure e costanti del gioco. Il campo è sempre 1280×640 "unità" (pixel virtuali): la tela si
 * ingrandisce per lo schermo, ma la logica ragiona sempre in queste unità, con l'asse y verso il basso.
 */

/** larghezza e altezza del campo */
export const W = 1280;
export const H = 640;
/** quota del parquet (i piedi dei giocatori) */
export const FLOOR = 568;

/** passo fisso della simulazione: 120 volte al secondo, uguale su ogni dispositivo */
export const STEP = 1 / 120;

/** gravità dei giocatori (px/s²): alta, per salti rapidi e "secchi" */
export const PLAYER_GRAVITY = 2600;
/** gravità della palla (px/s²): più bassa, per archi alti e leggibili */
export const BALL_GRAVITY = 1750;

/** planck lavora in metri: 50 unità = 1 metro */
export const PPM = 50;

/** raggio del pallone */
export const BALL_R = 22;

/** canestro: tabellone, ferro e linea da 3 */
export const BOARD_X = 34;
export const RIM_Y = FLOOR - 262;
/** tabellone: come quello vero, sale poco sopra il ferro (i tiri troppo lunghi lo superano) */
export const BOARD_TOP = RIM_Y - 82;
export const BOARD_H = 106;
export const RIM_W = 96;
export const RIM_GAP = 12;
/** distanza orizzontale dal centro del ferro oltre la quale il tiro vale 3 */
export const ARC = 430;

/** corpo dei giocatori (piedi → collo) */
export const HIP_H = 68;
export const TORSO_H = 56;
export const THIGH = 36;
export const SHIN = 36;
export const UPPER_ARM = 36;
export const FOREARM = 35;
/** mezza larghezza del corpo: due giocatori non si avvicinano più di 2×BODY_HALF */
export const BODY_HALF = 27;
/** raggio "di base" della testa (si moltiplica per la taglia del personaggio) */
export const HEAD_R = 60;

/** durata di una partita (secondi) e possesso massimo */
export const MATCH_TIME = 60;
export const SHOT_CLOCK = 8;
