/** La carriera: paste, miglioramenti, negozio. Solo conti, niente disegno; il salvataggio è in save.ts. */
import { CONFIG, COURT, DISTANCES, ITEMS, PLACES, READY, SKILLS, byId, type CourtPart, type Distance, type ItemKind, type Place, type PlaceId, type SkillId } from "./config";
import type { Grade } from "./sim";

/** un giocatore vero della squadra; le doti (1…5) vengono dalle sue statistiche */
export interface Player {
  slug: string;
  name: string;
  /** come si legge sulla maglia */
  shirt: string;
  number: string | null;
  role: string | null;
  talent: Record<SkillId, number>;
  /** lontano fino a questa data: si sblocca vincendo l'Odissea nella pagina Squadra */
  away: string | null;
}
export type CourtLevels = Record<CourtPart, number>;
export type SkillLevels = Record<SkillId, number>;
export interface Save {
  v: 1;
  paste: number;
  giocatore: string | null;
  campetto: PlaceId;
  aperti: PlaceId[];
  campetti: Partial<Record<PlaceId, CourtLevels>>;
  giocatori: Record<string, SkillLevels>;
  oggetti: string[];
  indossa: Record<ItemKind, string>;
  negozio: { livelli: Record<string, number>; da: number };
  numeri: { partite: number; canestri: number; perfetti: number; guadagnate: number; record: Partial<Record<PlaceId, number>> };
}

export const NO_COURT: CourtLevels = { retina: 0, tabellone: 0, luci: 0, tribune: 0, pubblico: 0 };
export const NO_SKILL: SkillLevels = { precisione: 0, raggio: 0, fuoco: 0, ricarica: 0 };
export const freshSave = (): Save => ({
  v: 1,
  paste: 0,
  giocatore: null,
  campetto: PLACES[0].id,
  aperti: [PLACES[0].id],
  campetti: {},
  giocatori: {},
  oggetti: ITEMS.filter((i) => i.prezzo === 0).map((i) => i.id),
  indossa: { pallone: "cuoio", divisa: "nera", scarpe: "legno", testa: "niente", esultanza: "pugno" },
  negozio: { livelli: {}, da: 0 },
  numeri: { partite: 0, canestri: 0, perfetti: 0, guadagnate: 0, record: {} },
});

export const courtOf = (s: Save, id: PlaceId = s.campetto): CourtLevels => ({ ...NO_COURT, ...s.campetti[id] });
export const skillsOf = (s: Save, slug: string | null): SkillLevels => ({ ...NO_SKILL, ...(slug ? s.giocatori[slug] : null) });
export const worn = (s: Save) => Object.values(s.indossa).map((id) => ITEMS.find((i) => i.id === id)).filter((i) => i !== undefined);

/** Le regole del tiro per chi gioca adesso: finestre, tempi, varianti del campetto. */
export interface Rules {
  distances: Distance[];
  ready: number;
  fire: number;
  wind: number;
  sway: number;
  dark: number | null;
}
/** quanto conta una dote naturale: poco, i miglioramenti contano di più */
const gift = (n: number) => (Math.max(1, Math.min(5, n)) - 1) / 4;

export function rulesFor(player: Pick<Player, "talent"> | null, skills: SkillLevels, place: Place, court: CourtLevels, items: { ricarica?: number; fuoco?: number }[]): Rules {
  const t = player?.talent ?? { precisione: 1, raggio: 1, fuoco: 1, ricarica: 1 };
  const step = (id: SkillId) => byId(SKILLS, id).passo;
  const wide = 1 + skills.precisione * step("precisione") + gift(t.precisione) * 0.08;
  // con il raggio le distanze lunghe si avvicinano alla larghezza della media
  const reach = Math.min(0.8, skills.raggio * step("raggio") + gift(t.raggio) * 0.1);
  const mid = byId(DISTANCES, "media");
  const good = 1 + court.tabellone * (byId(COURT, "tabellone").buono ?? 0);
  const v = place.variante;
  return {
    distances: DISTANCES.map((d) => {
      const near = (a: number, m: number) => (a < m ? a + (m - a) * reach : a);
      const perfetto = near(d.perfetto, mid.perfetto) * wide * (v.perfetto ?? 1);
      const buono = Math.max(perfetto * 1.35, near(d.buono, mid.buono) * good * (1 + (wide - 1) * 0.4) * (v.buono ?? 1));
      return { ...d, perfetto, buono: Math.min(buono, d.tempo * 0.3) };
    }),
    ready: Math.max(0.26, READY - skills.ricarica * step("ricarica") - gift(t.ricarica) * 0.03 - items.reduce((a, i) => a + (i.ricarica ?? 0), 0)),
    fire: CONFIG.fuoco.secondi + skills.fuoco * step("fuoco") + gift(t.fuoco) * 1.5 + items.reduce((a, i) => a + (i.fuoco ?? 0), 0),
    wind: v.vento ?? 0,
    sway: v.oscilla ?? 0,
    dark: v.buio ?? null,
  };
}

/** da dove si può tirare: metà campo si sblocca con il raggio */
export const reachable = (skills: SkillLevels) => DISTANCES.filter((d) => d.id !== "meta" || skills.raggio >= CONFIG.metaCampoDaRaggio);

export interface Basket {
  distance: Distance;
  grade: Grade;
  made: boolean;
  hot: boolean;
  /** canestri di fila, compreso questo */
  streak: number;
}
/** Quante paste vale un canestro. */
export function pay(b: Basket, place: Place, court: CourtLevels, items: { paste?: number }[]): number {
  if (!b.made) return 0;
  const perfect = b.grade === "perfetto";
  let p = b.distance.valore * place.moltiplica;
  if (perfect) p *= CONFIG.carriera.perfettoMoltiplica + court.retina * (byId(COURT, "retina").perfetti ?? 0);
  const bonus = COURT.reduce((a, c) => a + (c.canestri ?? 0) * (c.id === "pubblico" ? crowd(court) : court[c.id]), 0);
  p *= 1 + bonus + items.reduce((a, i) => a + (i.paste ?? 0), 0);
  if (b.hot) p *= CONFIG.fuoco.moltiplica;
  const { ogni, premio } = CONFIG.carriera.serie;
  if (b.streak > 0 && b.streak % ogni === 0) p += premio * place.moltiplica;
  return Math.max(1, Math.round(p));
}
/** il pubblico che ci sta: senza tribune entrano solo gli amici, poi un livello in più per ogni fila */
export const crowd = (c: CourtLevels) => Math.min(c.pubblico, c.tribune + 1);

// ---------------------------------------------------------------- comprare
export type Buy = { kind: "campetto"; id: PlaceId } | { kind: "parte"; id: CourtPart } | { kind: "abilita"; id: SkillId } | { kind: "oggetto"; id: string } | { kind: "negozio"; id: string };

/** Quanto costa il prossimo passo; null se è già al massimo o già tuo. */
export function price(s: Save, b: Buy): number | null {
  if (b.kind === "campetto") return s.aperti.includes(b.id) ? null : byId(PLACES, b.id).prezzo;
  if (b.kind === "parte") {
    const base = byId(COURT, b.id).prezzi[courtOf(s)[b.id]];
    // nei campetti più importanti anche i lavori costano di più
    return base === undefined ? null : Math.round((base * byId(PLACES, s.campetto).moltiplica) / 5) * 5;
  }
  if (b.kind === "abilita") {
    const n = skillsOf(s, s.giocatore)[b.id];
    return n >= CONFIG.abilitaLivelli ? null : Math.round((byId(SKILLS, b.id).prezzo * CONFIG.abilitaCresce ** n) / 5) * 5;
  }
  if (b.kind === "oggetto") return s.oggetti.includes(b.id) ? null : byId(ITEMS, b.id).prezzo;
  const n = s.negozio.livelli[b.id] ?? 0;
  const a = byId(CONFIG.negozio.articoli, b.id);
  return n >= CONFIG.negozio.livelli ? null : Math.round((a.prezzo * CONFIG.negozio.cresce ** n) / 5) * 5;
}
/** Perché non si può comprare adesso (oltre al prezzo). */
export function blocked(s: Save, b: Buy): string | null {
  if (b.kind === "campetto") {
    const i = PLACES.findIndex((p) => p.id === b.id);
    return i > 0 && !s.aperti.includes(PLACES[i - 1].id) ? `Prima serve: ${PLACES[i - 1].nome}` : null;
  }
  if (b.kind === "parte" && b.id === "pubblico") {
    const c = courtOf(s);
    return c.pubblico > c.tribune && c.pubblico < byId(COURT, "pubblico").prezzi.length ? "Servono altre tribune" : null;
  }
  if (b.kind === "abilita" && !s.giocatore) return "Scegli un giocatore";
  return null;
}
export function buy(s: Save, b: Buy, now: number): Save {
  const cost = price(s, b);
  if (cost === null || cost > s.paste || blocked(s, b)) return s;
  // prima di cambiare il negozio si mette da parte quello che ha già fruttato
  const next: Save = { ...s, paste: s.paste - cost };
  if (b.kind === "campetto") return { ...next, aperti: [...s.aperti, b.id], campetto: b.id };
  if (b.kind === "parte") {
    const c = courtOf(s);
    return { ...next, campetti: { ...s.campetti, [s.campetto]: { ...c, [b.id]: c[b.id] + 1 } } };
  }
  if (b.kind === "abilita") {
    const k = skillsOf(s, s.giocatore);
    return { ...next, giocatori: { ...s.giocatori, [s.giocatore!]: { ...k, [b.id]: k[b.id] + 1 } } };
  }
  if (b.kind === "oggetto") {
    const item = byId(ITEMS, b.id);
    return { ...next, oggetti: [...s.oggetti, b.id], indossa: { ...s.indossa, [item.tipo]: b.id } };
  }
  const done = shopReady(s, now);
  return { ...next, paste: next.paste + done, negozio: { livelli: { ...s.negozio.livelli, [b.id]: (s.negozio.livelli[b.id] ?? 0) + 1 }, da: now } };
}
export function wear(s: Save, id: string): Save {
  const item = ITEMS.find((i) => i.id === id);
  return item && s.oggetti.includes(id) ? { ...s, indossa: { ...s.indossa, [item.tipo]: id } } : s;
}

// ---------------------------------------------------------------- il negozio lavora anche a gioco chiuso
export const shopRate = (s: Save) => CONFIG.negozio.articoli.reduce((a, x) => a + x.ora * (s.negozio.livelli[x.id] ?? 0), 0);
export const shopLimit = (s: Save) => shopRate(s) * CONFIG.negozio.oreMassime;
export function shopReady(s: Save, now: number): number {
  if (!s.negozio.da) return 0;
  // l'orologio del telefono può tornare indietro: mai meno di zero
  const hours = Math.max(0, now - s.negozio.da) / 3_600_000;
  return Math.floor(Math.min(CONFIG.negozio.oreMassime, hours) * shopRate(s));
}
export function collect(s: Save, now: number): Save {
  const n = shopReady(s, now);
  return n > 0 ? { ...s, paste: s.paste + n, negozio: { ...s.negozio, da: now } } : s;
}

export interface Tally {
  paste: number;
  shots: number;
  made: number;
  perfect: number;
  best: number;
}
/** Fine della partita: si incassa e si aggiornano i numeri. */
export function finish(s: Save, t: Tally): { save: Save; record: boolean } {
  const before = s.numeri.record[s.campetto] ?? 0;
  const record = t.paste > before && t.paste > 0;
  return {
    record,
    save: {
      ...s,
      paste: s.paste + t.paste,
      numeri: {
        partite: s.numeri.partite + 1,
        canestri: s.numeri.canestri + t.made,
        perfetti: s.numeri.perfetti + t.perfect,
        guadagnate: s.numeri.guadagnate + t.paste,
        record: record ? { ...s.numeri.record, [s.campetto]: t.paste } : s.numeri.record,
      },
    },
  };
}

/** Le regole uguali per tutti: sfide e BOLO non contano miglioramenti né campetto. */
export const FAIR: Rules = { distances: DISTANCES, ready: 0.42, fire: CONFIG.fuoco.secondi, wind: 0, sway: 0, dark: null };

/** Le doti (1…5) dalle statistiche vere. Con pochi tiri tentati si resta vicini alla media: tre canestri non fanno un cecchino. */
export function talentFrom(c: { games?: number | null; points?: number | null; fg2m?: number | null; fg2a?: number | null; fg3m?: number | null; fg3a?: number | null; reb?: number | null; ast?: number | null; stl?: number | null } | null): Record<SkillId, number> {
  const n = (v: number | null | undefined) => v ?? 0;
  const pips = (v: number, low: number, high: number) => Math.max(1, Math.min(5, Math.round(1 + (4 * (v - low)) / (high - low))));
  const games = Math.max(1, n(c?.games));
  return {
    precisione: pips((n(c?.fg2m) + 16) / (n(c?.fg2a) + 40), 0.3, 0.52),
    raggio: pips((n(c?.fg3m) + 7) / (n(c?.fg3a) + 40), 0.11, 0.27),
    fuoco: pips(n(c?.points) / games, 1, 11),
    ricarica: pips((n(c?.reb) + n(c?.ast) + n(c?.stl)) / games, 1, 9),
  };
}
