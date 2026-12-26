/**
 * Chi sta dentro le lame di vetro del ponte, nell'ordine in cui si incontra scorrendo la stagione. Le figure le prepara
 * scripts/scene/lame.py: chi arriva nuovo si aggiunge lì e qui. Il personaggio da sbloccare non ci va.
 * Ognuno ha una lama sola e si vede intero: ai due capi del ponte ci sono lame di sola luce.
 */
export const TEAM_BLADES = [
  "francesco-cassanelli",
  "federico-hrvatin",
  "gianmarco-tomba",
  "luca-biolchini",
  "samuele-morando",
  "matteo-mazzanti",
  "filippo-corriere",
  "andrea-maccaferri",
  "davide-nanni",
  "simone-venturi",
  "tommaso-biscarini",
  "marcello-lagna",
  "francesco-carini",
  "filippo-bertuzzi",
  "tommaso-pedretti",
].map((slug) => `/scene/lame/${slug}.webp`);
