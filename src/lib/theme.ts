/** Il colore della barra del telefono: il sito ha un tema solo, scuro. */
export const THEME_COLOR = "#07170f";

/** I tre colori del logo fra cui si sceglie quello del sito (globals.css). Il primo è quello di partenza. */
export const COLOURS = [
  { id: "verde", name: "Verde", dot: "#7ddb5f" },
  { id: "azzurro", name: "Azzurro", dot: "#62cdee" },
  { id: "arancio", name: "Arancio", dot: "#f9902a" },
] as const;
export type Colour = (typeof COLOURS)[number]["id"];
export const COLOUR_KEY = "sg-colore";

/**
 * Va inserito nel <head>: mette il colore scelto e gli effetti leggeri (scene/pace.ts) prima del primo disegno, e fa partire l'introduzione (scene.css) una
 * volta per visita, non alle ricariche. Toglie anche la vecchia scelta del tema chiaro, che non c'è più.
 */
export const bootScript = `try{localStorage.removeItem("sg-theme");var c=localStorage.getItem("${COLOUR_KEY}");if(c==="azzurro"||c==="arancio")document.documentElement.dataset.colore=c;var e=localStorage.getItem("sg-effetti");if((e&&e.indexOf("leggeri")===0)||(!e&&navigator.deviceMemory&&navigator.deviceMemory<=3))document.documentElement.dataset.effetti="leggeri";if(!sessionStorage.getItem("sg-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("sg-intro","1");document.documentElement.dataset.intro=""}}catch(e){}`;
