/**
 * Tutti i numeri del gioco in un posto solo. Unità: pixel "logici" (campo 1600×720) e secondi.
 * L'asse y va verso il basso: più piccolo = più in alto.
 * Per rifinire il gioco si cambiano questi valori e si rilancia lo script di prova:
 *   npx tsx scripts/head-basket/balance.ts
 */
export const CONFIG = {
  /** passo fisso della simulazione: 60 volte al secondo, uguale su ogni dispositivo */
  step: 1 / 60,

  world: {
    width: 1600,
    height: 720,
    /** quota dei piedi dei giocatori: a due terzi dello schermo; sotto c'è il parquet in prospettiva (e i tasti) */
    floor: 485,
    /** metà campo: chi tira dalla propria metà fa 3 punti */
    mid: 800,
  },

  hoop: {
    /** faccia del tabellone, misurata dal bordo del campo: ferri distanti 1100 (circa 6,5 giocatori) */
    boardX: 188,
    /** quanto sale il tabellone sopra il ferro e quanto scende sotto */
    boardAbove: 92,
    boardBelow: 22,
    /** altezza del ferro da terra */
    rimHeight: 330,
    /** apertura del ferro (spazio libero tra i due bordi) */
    rimOpening: 90,
    /** spessore del ferro (raggio dei due bordi) */
    rimEdge: 5,
    /** distanza tra tabellone e bordo posteriore del ferro */
    rimGap: 12,
  },

  ball: {
    radius: 22,
    gravity: 1400,
    /** rimbalzi: quanta velocità resta dopo il contatto (0 = si ferma, 1 = rimbalzo perfetto) */
    floorBounce: 0.74,
    rimBounce: 0.5,
    boardBounce: 0.62,
    wallBounce: 0.7,
    /** attrito sul parquet quando rotola */
    floorFriction: 0.985,
    maxSpeed: 2400,
    /** sotto-passi per le collisioni (niente palla che "salta" attraverso il ferro) */
    substeps: 4,
  },

  player: {
    /** altezza dai piedi alla cima della testa */
    height: 170,
    /** mezza larghezza del corpo: due giocatori non si avvicinano più di 2× */
    halfWidth: 26,
    run: 560,
    /** quanto in fretta si raggiunge la velocità di corsa (a terra / in aria) */
    accelGround: 14,
    accelAir: 5,
    gravity: 2200,
    jumpSpeed: 900,
    /** lasciando presto il salto, la velocità verso l'alto si riduce così (salto corto) */
    jumpCut: 0.55,
    /** con la palla si corre un filo più piano */
    ballSpeed: 0.94,
    /** limite di movimento dai bordi del campo */
    margin: 40,
    /** chi ha la palla addosso al difensore rallenta (non è un muro: si può passare, con lo scatto senza perdere tempo) */
    contactSlow: 0.4,
  },

  dash: {
    /** lo scatto passa attraverso l'avversario solo se lui si sta muovendo più di così (px/s) */
    setDefender: 200,
    speed: 1150,
    time: 0.2,
    cooldown: 1.1,
    /** dopo lo scatto, per quanto il salto fa partire la schiacciata */
    dunkWindow: 0.3,
  },

  shot: {
    /** salto del tiro da terra (frazione del salto pieno); il rilascio è in cima */
    jumpFraction: 0.62,
    /** errore (deviazione standard, in px sul punto di arrivo): base + per pixel di distanza */
    // tarati con scripts/head-basket/balance.ts: liberi ≈ 75% da 2 e 50% da 3
    errorBase: 26,
    errorPerPx: 0.1,
    /** errore extra con il difensore vicino: si somma in proporzione a quanto è vicino (0…1) */
    errorDefender: 0.8,
    /** distanza entro cui il difensore disturba, e quanto in più se salta */
    defenderRange: 150,
    defenderJumping: 1.6,
    /** errore extra con poca energia: ×(1 + fatigue × quanto manca al verde) */
    // con energia intorno a 20: ≈ 45% da 2 e 20% da 3. Pesa di più sui tiri lunghi:
    // ×(1 + errorFatigue × stanchezza × (fatigueBase + distanza / fatigueDist))
    errorFatigue: 2.6,
    fatigueBase: 0.55,
    fatigueDist: 550,
    /** tirando a mano in cima al salto (velocità verticale sotto questa soglia) l'errore cala */
    apexWindow: 140,
    apexBonus: 0.8,
    /** arco: quanto sale la palla sopra il ferro (base + per pixel di distanza), con un tetto */
    arcBase: 90,
    arcPerPx: 0.2,
    arcMaxTop: 24,
    /** effetto all'indietro (giri al secondo, solo visivo e per i rimbalzi sul ferro) */
    backspin: 8,
  },

  block: {
    /** la stoppata vale solo nella prima parte del volo */
    window: 0.32,
    /** raggio della mano che stoppa */
    reach: 34,
  },

  dunk: {
    /** distanza orizzontale massima dal ferro per schiacciare */
    range: 270,
    /** due tocchi su "mano" entro questo tempo = schiacciata */
    doubleTap: 0.3,
    /** durata del volo verso il ferro (vicino / al limite) */
    timeMin: 0.34,
    timeMax: 0.55,
    /** il difensore la stoppa se la sua mano arriva sulla palla prima di questa frazione del volo */
    blockable: 0.95,
    blockReach: 56,
    /** sotto questa energia la schiacciata può finire sul ferro */
    tiredEnergy: 30,
    tiredMiss: 0.45,
  },

  steal: {
    /** distanza dalla palla entro cui la mano ci arriva */
    reach: 78,
    /** probabilità: base, + bonus se la palla è bassa nel palleggio, × se il difensore è dietro */
    base: 0.14,
    lowBall: 0.22,
    behind: 0.5,
    /** tentativo fallito: stordito per un attimo */
    failStun: 0.45,
    /** chi prende la palla non può perderla subito (niente ping-pong) */
    immunity: 0.5,
  },

  pickup: {
    /** raggio entro cui un giocatore prende la palla libera */
    reach: 40,
    /** dopo aver perso o tirato la palla, per quanto non la si riprende */
    afterLose: 0.4,
  },

  /** dove sta la palla in mano, rispetto ai piedi (avanti, in su): in aria davanti al viso, in schiacciata sopra */
  hold: {
    airX: 34,
    airY: 160,
    dunkX: 36,
    dunkY: 172,
  },

  dribble: {
    /** durata di un rimbalzo del palleggio, fermo / di corsa */
    period: 0.5,
    periodRun: 0.36,
    /** quanto sale la palla nel palleggio */
    height: 62,
    /** distanza dal corpo */
    offset: 34,
  },

  energy: {
    max: 100,
    cost2: 10,
    cost3: 18,
    costDunk: 15,
    costDash: 5,
    /** recupero al secondo */
    regenCourt: 1,
    regenBench: 4,
    /** colori della barra */
    green: 60,
    yellow: 30,
    /** sotto il verde: quanto cala la velocità al massimo (a energia 0) */
    speedPenalty: 0.12,
  },

  /** mossa personale: secondi per riempire la barra (stoppate, rubate e canestri subiti la caricano di più) */
  move: {
    fillTime: 42,
  },

  match: {
    duration: 90,
    /** pausa dopo un canestro (festa), poi rimessa */
    afterScore: 1.3,
    /** pausa prima della palla a due */
    tipoffDelay: 0.8,
    /** finestra per i cambi dopo un canestro */
    subWindow: 2,
  },

  input: {
    /** un tasto premuto resta "valido" per questo tempo, se l'azione non è ancora possibile */
    buffer: 0.1,
  },
} as const;

export type Config = typeof CONFIG;

/** misure derivate, comode da usare */
export const W = CONFIG.world.width;
export const H = CONFIG.world.height;
export const FLOOR = CONFIG.world.floor;
export const MID = CONFIG.world.mid;
export const RIM_Y = FLOOR - CONFIG.hoop.rimHeight;
export const BALL_R = CONFIG.ball.radius;
export const DT = CONFIG.step;
