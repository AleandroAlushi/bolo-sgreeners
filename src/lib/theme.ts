/** Il colore della barra del telefono: il sito ha un tema solo, scuro. */
export const THEME_COLOR = "#07170f";

/**
 * Va inserito nel <head>: l'introduzione con i palloni (scene.css) parte una volta per visita, alle
 * ricariche non si ripete. Toglie anche la vecchia scelta del tema chiaro, che non c'è più.
 */
export const bootScript = `try{localStorage.removeItem("sg-theme");if(!sessionStorage.getItem("sg-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("sg-intro","1");document.documentElement.dataset.intro=""}}catch(e){}`;
