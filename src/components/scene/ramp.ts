/** I quattro colori delle lame e delle assi, dal primo all'ultimo: azzurro, verde, giallo, arancio. */
export const RAMP = ["#1fa6dc", "#1fb866", "#a9bf14", "#f0801a"];
/** Il colore a un certo punto della fila (0 = primo, 1 = ultimo), per il CSS. */
export function rampColour(t: number) {
  const x = Math.min(0.999, Math.max(0, t)) * (RAMP.length - 1);
  const k = Math.floor(x);
  return `color-mix(in srgb, ${RAMP[k + 1]} ${Math.round((x - k) * 100)}%, ${RAMP[k]})`;
}
