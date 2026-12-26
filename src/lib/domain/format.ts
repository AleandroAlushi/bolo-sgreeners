/** Formattazione in italiano (date, numeri, percentuali). Funzioni pure, usabili ovunque. */

const toUtcDate = (iso: string) => new Date(`${iso.slice(0, 10)}T12:00:00Z`);

const fmtShort = new Intl.DateTimeFormat("it-IT", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const fmtLong = new Intl.DateTimeFormat("it-IT", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const fmtDayMonth = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "short", timeZone: "UTC" });
const fmtMonthYear = new Intl.DateTimeFormat("it-IT", { month: "long", year: "numeric", timeZone: "UTC" });

export function formatDate(iso: string | null | undefined, style: "short" | "long" | "day-month" = "short"): string {
  if (!iso) return "Data da definire";
  const d = toUtcDate(iso);
  if (style === "long") return fmtLong.format(d);
  if (style === "day-month") return fmtDayMonth.format(d);
  return fmtShort.format(d);
}

const fmtBirthday = new Intl.DateTimeFormat("it-IT", { day: "numeric", month: "long", timeZone: "UTC" });
/** "1995-11-12" → "12 novembre" (senza anno) */
export const formatBirthday = (iso: string) => fmtBirthday.format(toUtcDate(iso));

export const formatMonthYear = (iso: string) => {
  const s = fmtMonthYear.format(toUtcDate(iso));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

export const formatTime = (time: string | null | undefined) => (time ? time.slice(0, 5) : null);

/** Minuti giocati in minuti e secondi: 15.9 → "15:54". */
export function formatMinutes(minutes: number | null | undefined): string {
  if (minutes === null || minutes === undefined || Number.isNaN(minutes)) return "–";
  const total = Math.round(minutes * 60);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, "0")}`;
}

const numberFormats = new Map<number, Intl.NumberFormat>();
export function formatNumber(value: number | null | undefined, decimals = 0): string {
  if (value === null || value === undefined || Number.isNaN(value)) return "–";
  let f = numberFormats.get(decimals);
  if (!f) {
    f = new Intl.NumberFormat("it-IT", {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
      // sempre "1.221": senza, server e browser non erano d'accordo sui numeri di quattro cifre
      useGrouping: "always",
    });
    numberFormats.set(decimals, f);
  }
  return f.format(value);
}

/** 0.4567 → "45,7%" */
export const formatPct = (ratio: number | null | undefined, decimals = 1) =>
  ratio === null || ratio === undefined || Number.isNaN(ratio) ? "–" : `${formatNumber(ratio * 100, decimals)}%`;

/** "Francesco Giordani" → "F. Giordani" (dove il nome intero non ci sta) */
export const initialName = (name: string) => name.replace(/^(\S)\S*\s+(?=\S)/, "$1. ");

/** Trattini invisibili fra le sillabe: nelle colonne strette "Jailbreakers" va a capo come "Jail-breakers" */
export const syllables = (text: string) =>
  text.replace(/([a-z][aeiou])([b-df-hj-np-tv-z]*?)(?=(?:[bcdfgptv][lr]|ch|gh|gn|[b-df-hj-np-tv-z])[aeiou])/gi, "$1$2\u00AD");

export const formatSigned = (n: number | null | undefined) =>
  n === null || n === undefined ? "–" : n > 0 ? `+${n}` : String(n);

/** "8-13" dai valori realizzati/tentati */
export const formatMadeAttempted = (made: number | null | undefined, att: number | null | undefined) =>
  made === null || made === undefined || att === null || att === undefined ? "–" : `${made}/${att}`;

export const ratio = (num: number | null | undefined, den: number | null | undefined) =>
  num === null || num === undefined || !den ? null : num / den;
