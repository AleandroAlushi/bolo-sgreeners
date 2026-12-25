/** Tema chiaro/scuro: chiave salvata nel browser e colore della barra del telefono per ciascun tema. */
export const THEME_KEY = "sg-theme";
export const THEME_COLORS = { dark: "#0c2a20", light: "#edf7fa" } as const;

/**
 * Applica il tema salvato prima che la pagina si disegni (niente lampo scuro → chiaro).
 * Va inserito nel <head>; di default il tema è quello scuro.
 * L'introduzione con i palloni (scene.css) parte una volta per visita: alle ricariche non si ripete.
 */
export const themeBootScript = `try{if(localStorage.getItem("${THEME_KEY}")==="light"){document.documentElement.dataset.theme="light";var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="${THEME_COLORS.light}"}if(!sessionStorage.getItem("sg-intro")&&!matchMedia("(prefers-reduced-motion: reduce)").matches){sessionStorage.setItem("sg-intro","1");document.documentElement.dataset.intro=""}}catch(e){}`;
