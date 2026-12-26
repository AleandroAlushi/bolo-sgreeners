/** Il salvataggio sta sul telefono (localStorage): si gioca senza registrarsi. */
import { ITEMS, PLACES, type ItemKind } from "./config";
import { freshSave, type Save } from "./career";

const KEY = "sg-tiro";

/** Un salvataggio vecchio, rovinato o ritoccato non deve bloccare il gioco: si tiene quello che ha senso. */
export function repair(raw: unknown): Save {
  const base = freshSave();
  if (!raw || typeof raw !== "object") return base;
  const r = raw as Partial<Save>;
  const num = (v: unknown) => (typeof v === "number" && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const obj = <T extends object>(v: unknown, or: T): T => (v && typeof v === "object" && !Array.isArray(v) ? (v as T) : or);
  const levels = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, Math.min(9, num(v))]));
  const known = new Set(ITEMS.map((i) => i.id));
  const oggetti = [...new Set([...base.oggetti, ...(Array.isArray(r.oggetti) ? r.oggetti : [])])].filter((i) => known.has(i));
  const aperti = PLACES.map((p) => p.id).filter((id) => id === PLACES[0].id || (Array.isArray(r.aperti) && r.aperti.includes(id)));
  const indossa = { ...base.indossa };
  for (const k of Object.keys(indossa) as ItemKind[]) {
    const id = obj(r.indossa, {} as Save["indossa"])[k];
    if (oggetti.includes(id) && ITEMS.find((i) => i.id === id)?.tipo === k) indossa[k] = id;
  }
  const n = obj(r.numeri, base.numeri);
  const shop = obj(r.negozio, base.negozio);
  return {
    v: 1,
    paste: num(r.paste),
    giocatore: typeof r.giocatore === "string" ? r.giocatore : null,
    campetto: r.campetto && aperti.includes(r.campetto) ? r.campetto : PLACES[0].id,
    aperti,
    campetti: Object.fromEntries(Object.entries(obj(r.campetti, {})).map(([k, v]) => [k, levels(obj(v, {}))])) as Save["campetti"],
    giocatori: Object.fromEntries(Object.entries(obj(r.giocatori, {})).map(([k, v]) => [k, levels(obj(v, {}))])) as Save["giocatori"],
    oggetti,
    indossa,
    negozio: { livelli: levels(obj(shop.livelli, {})) as Record<string, number>, da: num(shop.da) },
    numeri: { partite: num(n.partite), canestri: num(n.canestri), perfetti: num(n.perfetti), guadagnate: num(n.guadagnate), record: levelsFree(obj(n.record, {})) },
  };
  function levelsFree(o: object) {
    return Object.fromEntries(Object.entries(o).map(([k, v]) => [k, num(v)]));
  }
}

let cache: Save | null = null;
const listeners = new Set<() => void>();
export function readSave(): Save {
  if (cache) return cache;
  try {
    cache = repair(JSON.parse(localStorage.getItem(KEY) ?? "null"));
  } catch {
    cache = freshSave();
  }
  return cache;
}
export function writeSave(change: (s: Save) => Save) {
  const next = change(readSave());
  if (next === cache) return;
  cache = next;
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    /* navigazione privata: vale solo per questa visita */
  }
  listeners.forEach((l) => l());
}
export function onSave(l: () => void) {
  listeners.add(l);
  const other = (e: StorageEvent) => {
    if (e.key !== KEY) return;
    cache = null;
    l();
  };
  window.addEventListener("storage", other);
  return () => {
    listeners.delete(l);
    window.removeEventListener("storage", other);
  };
}
