/**
 * Chi sta dentro le lame di vetro del ponte, nell'ordine in cui si incontra scorrendo la stagione. Le figure le prepara
 * scripts/scene/lame.py: chi arriva nuovo si aggiunge lì e qui. Il personaggio da sbloccare non ci va.
 */
export const TEAM_BLADES = [
  "simone-trisolini",
  "tommaso-biscarini",
  "federico-hrvatin",
  "gianmarco-tomba",
  "luca-biolchini",
  "samuele-morando",
  "matteo-mazzanti",
  "filippo-corriere",
  "andrea-maccaferri",
  "simone-venturi",
  "filippo-bertuzzi",
  "davide-nanni",
  "francesco-carini",
  "marcello-lagna",
  "tommaso-pedretti",
].map((slug) => `/scene/lame/${slug}.webp`);
