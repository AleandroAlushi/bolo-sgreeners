/**
 * Consenso ai cookie non tecnici (oggi solo Microsoft Clarity), salvato sul telefono.
 * Regole del Garante privacy: niente si attiva prima del sì, "Rifiuta" vale quanto "Accetta",
 * chiudere il banner equivale a rifiutare e la scelta non si richiede prima di 6 mesi.
 * Vercel Web Analytics non usa cookie e non riconosce le persone: non ha bisogno del consenso.
 */
export const CONSENT_KEY = "sg-consenso-cookie";
/** cambiarla fa ricomparire il banner a tutti (es. quando si aggiunge un nuovo servizio) */
export const CONSENT_VERSION = 1;
const SIX_MONTHS = 182 * 24 * 60 * 60 * 1000;
/** evento per riaprire il banner dal link "Preferenze cookie" */
export const OPEN_CONSENT_EVENT = "sg-apri-consenso";

export interface Consent {
  v: number;
  analytics: boolean;
  at: number;
}

export function readConsent(): Consent | null {
  try {
    const c = JSON.parse(localStorage.getItem(CONSENT_KEY) ?? "null") as Consent | null;
    if (!c || c.v !== CONSENT_VERSION || Date.now() - c.at > SIX_MONTHS) return null;
    return c;
  } catch {
    return null;
  }
}

export function saveConsent(analytics: boolean): Consent {
  const c: Consent = { v: CONSENT_VERSION, analytics, at: Date.now() };
  try {
    localStorage.setItem(CONSENT_KEY, JSON.stringify(c));
  } catch {}
  return c;
}

/** pagine riservate: Clarity non registra mai lì (dati della squadra, statistiche live) */
export const isPrivatePath = (path: string) => /^\/(admin|area-squadra)(\/|$)/.test(path);
